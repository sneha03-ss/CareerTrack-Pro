import dotenv from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { connectDatabase } from "../config/db.js";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(scriptDirectory, "../../.env"), quiet: true });

export const LEGACY_INDEX_NAME = "username_1";
export const PARTIAL_INDEX_NAME = "username_string_unique";
export const EMAIL_INDEX_NAME = "email_1";
export const APPLY_CONFIRMATION = "YES_I_HAVE_REVIEWED_USERNAME_INDEX_MIGRATION";

const usernameKey = { username: 1 };
const emailKey = { email: 1 };
const partialFilterExpression = { username: { $type: "string" } };

function sameIndexKey(index, expectedKey) {
  return (
    index &&
    Object.keys(index.key || {}).length === Object.keys(expectedKey).length &&
    Object.entries(expectedKey).every(([field, direction]) => index.key[field] === direction)
  );
}

function samePartialFilter(index, expectedFilter) {
  return JSON.stringify(index?.partialFilterExpression) === JSON.stringify(expectedFilter);
}

export function getMigrationMode(args, env) {
  const unexpectedArguments = args.filter((argument) => argument !== "--apply");
  if (unexpectedArguments.length > 0) {
    throw new Error("Unsupported migration argument.");
  }

  const apply = args.includes("--apply");
  if (apply && env.CONFIRM_USERNAME_INDEX_MIGRATION !== APPLY_CONFIRMATION) {
    throw new Error("Apply requires the explicit migration confirmation setting.");
  }

  return apply ? "apply" : "dry-run";
}

export function validateIndexDefinitions(indexes) {
  const legacyIndex = indexes.find((index) => index.name === LEGACY_INDEX_NAME);
  const partialIndex = indexes.find((index) => index.name === PARTIAL_INDEX_NAME);
  const emailIndex = indexes.find((index) => index.name === EMAIL_INDEX_NAME);

  if (!emailIndex || !sameIndexKey(emailIndex, emailKey) || emailIndex.unique !== true) {
    throw new Error("The expected unique email index is missing or has an unexpected definition.");
  }
  if (emailIndex.collation || emailIndex.sparse === true) {
    throw new Error("The email index has unexpected options; migration stopped without changing indexes.");
  }

  if (
    legacyIndex &&
    (!sameIndexKey(legacyIndex, usernameKey) ||
      legacyIndex.unique !== true ||
      legacyIndex.sparse === true ||
      legacyIndex.partialFilterExpression ||
      legacyIndex.collation)
  ) {
    throw new Error("The legacy username index has an unexpected definition.");
  }

  if (
    partialIndex &&
    (!sameIndexKey(partialIndex, usernameKey) ||
      partialIndex.unique !== true ||
      partialIndex.collation ||
      !samePartialFilter(partialIndex, partialFilterExpression))
  ) {
    throw new Error("The replacement username index exists with an unexpected definition.");
  }

  if (!legacyIndex && !partialIndex) {
    throw new Error("Neither the expected legacy nor replacement username index exists.");
  }

  return { legacyIndex, partialIndex, emailIndex };
}

async function getUsernameDataIssues(users) {
  const [nonStringResult, invalidStringResult, duplicateResult] = await Promise.all([
    users.aggregate([
      { $match: { username: { $exists: true } } },
      { $project: { type: { $type: "$username" } } },
      { $match: { type: { $ne: "string" } } },
      { $count: "count" },
    ]).toArray(),
    users.aggregate([
      { $match: { $expr: { $eq: [{ $type: "$username" }, "string"] } } },
      {
        $project: {
          normalized: { $trim: { input: "$username" } },
          isTrimmed: { $eq: ["$username", { $trim: { input: "$username" } }] },
        },
      },
      { $match: { $or: [{ normalized: "" }, { isTrimmed: false }] } },
      { $count: "count" },
    ]).toArray(),
    users.aggregate([
      { $match: { $expr: { $eq: [{ $type: "$username" }, "string"] } } },
      {
        $group: {
          _id: { $trim: { input: "$username" } },
          count: { $sum: 1 },
        },
      },
      { $match: { count: { $gt: 1 } } },
      {
        $group: {
          _id: null,
          groups: { $sum: 1 },
          documents: { $sum: "$count" },
        },
      },
      { $project: { _id: 0, groups: 1, documents: 1 } },
    ]).toArray(),
  ]);

  return {
    nonStringUsernames: nonStringResult[0]?.count || 0,
    blankOrUntrimmedUsernames: invalidStringResult[0]?.count || 0,
    duplicateUsernameGroups: duplicateResult[0]?.groups || 0,
    documentsInDuplicateUsernameGroups: duplicateResult[0]?.documents || 0,
  };
}

function assertNoUsernameDataIssues(issues) {
  const hasIssues = Object.values(issues).some((count) => count > 0);
  if (hasIssues) {
    throw new Error("Username data validation found invalid or duplicate values; no index was dropped.");
  }
}

function sameEmailIndex(before, after) {
  return (
    sameIndexKey(after, emailKey) &&
    after.unique === before.unique &&
    after.sparse === before.sparse &&
    JSON.stringify(after.partialFilterExpression) ===
      JSON.stringify(before.partialFilterExpression)
  );
}

export async function runUsernameIndexMigration({ mode, users }) {
  if (mode !== "dry-run" && mode !== "apply") {
    throw new Error("Migration mode must be dry-run or apply.");
  }

  const indexesBefore = await users.listIndexes().toArray();
  const { legacyIndex, partialIndex, emailIndex } =
    validateIndexDefinitions(indexesBefore);
  const issues = await getUsernameDataIssues(users);
  assertNoUsernameDataIssues(issues);

  console.log("Username index preflight passed. Username values are not displayed.");
  console.log(`Data validation counts: ${JSON.stringify(issues)}`);

  if (!legacyIndex) {
    console.log("The replacement index already exists and the legacy index is absent; no change is needed.");
    return;
  }

  let replacementExists = Boolean(partialIndex);
  if (mode === "dry-run") {
    console.log(
      `Dry run only: would create ${PARTIAL_INDEX_NAME}, verify it, then drop only ${LEGACY_INDEX_NAME}.`
    );
    return;
  }

  if (!replacementExists) {
    await users.createIndex(usernameKey, {
      name: PARTIAL_INDEX_NAME,
      unique: true,
      partialFilterExpression,
    });
    replacementExists = true;
  }

  const indexesAfterCreate = await users.listIndexes().toArray();
  const verified = validateIndexDefinitions(indexesAfterCreate);
  if (!verified.partialIndex) {
    throw new Error("Replacement index verification failed; the legacy index was not dropped.");
  }

  const finalIssues = await getUsernameDataIssues(users);
  assertNoUsernameDataIssues(finalIssues);

  const emailIndexAfter = indexesAfterCreate.find(
    (index) => index.name === EMAIL_INDEX_NAME
  );
  if (!sameEmailIndex(emailIndex, emailIndexAfter)) {
    throw new Error("The email index changed unexpectedly; the legacy username index was not dropped.");
  }

  if (!replacementExists) {
    throw new Error("Replacement index was not created; the legacy index was not dropped.");
  }

  await users.dropIndex(LEGACY_INDEX_NAME);

  const indexesAfterDrop = await users.listIndexes().toArray();
  const finalIndexes = validateIndexDefinitions(indexesAfterDrop);
  if (finalIndexes.legacyIndex || !finalIndexes.partialIndex) {
    throw new Error("Final index verification failed after dropping the legacy index.");
  }
  if (!sameEmailIndex(emailIndex, finalIndexes.emailIndex)) {
    throw new Error("Final verification found an unexpected email index change.");
  }

  console.log(`Migration complete: ${PARTIAL_INDEX_NAME} is active; ${LEGACY_INDEX_NAME} was removed.`);
}

async function main() {
  const mode = getMigrationMode(process.argv.slice(2), process.env);
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI must be configured for index inspection.");
  }

  await connectDatabase(process.env.MONGO_URI);
  const users = mongoose.connection.db.collection("users");
  await runUsernameIndexMigration({ mode, users });
}

const invokedPath = process.argv[1]
  ? path.resolve(process.argv[1])
  : undefined;
if (invokedPath === fileURLToPath(import.meta.url)) {
  main()
  .catch(() => {
    console.error(
      "Username index migration stopped. Review local diagnostics; connection details and document values are suppressed."
    );
      process.exitCode = 1;
    })
    .finally(async () => {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    });
}
