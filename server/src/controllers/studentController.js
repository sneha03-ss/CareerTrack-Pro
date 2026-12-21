import mongoose from "mongoose";
import { validateStudentProfileUpdate } from "../utils/studentValidation.js";

const applicationStatuses = [
  "Applied",
  "Under Review",
  "Shortlisted",
  "Interview",
  "Selected",
  "Rejected",
];

function profileDocument(profile) {
  if (!profile) return null;
  const value = typeof profile.toObject === "function" ? profile.toObject() : profile;
  const { user, __v, ...safeProfile } = value;
  return safeProfile;
}

function profileCompletion(user, profile) {
  const education = profile?.education || {};
  const checks = [
    { key: "name", label: "Add your name", complete: Boolean(user.name?.trim()) },
    { key: "contact", label: "Add a phone number", complete: Boolean(profile?.phone?.trim()) },
    { key: "location", label: "Add your location", complete: Boolean(profile?.location?.trim()) },
    { key: "education", label: "Add your education", complete: Boolean(education.institution && education.degree) },
    { key: "skills", label: "Add at least one skill", complete: Boolean(profile?.skills?.length) },
    { key: "resume", label: "Add a resume link", complete: Boolean(profile?.resumeUrl?.trim()) },
  ];
  const completed = checks.filter((check) => check.complete).length;

  return {
    percentage: Math.round((completed / checks.length) * 100),
    completed,
    total: checks.length,
    items: checks.map(({ key, label, complete }) => ({ key, label, complete })),
  };
}

function makeQuery(model, filter, select, populate) {
  let query = model.find(filter);
  if (query.sort) query = query.sort({ createdAt: -1 });
  if (query.limit) query = query.limit(5);
  if (query.select && select) query = query.select(select);
  if (query.populate && populate) query = query.populate(populate);
  if (query.lean) query = query.lean();
  return query;
}

function applicationSummary(application) {
  return {
    id: String(application._id),
    status: application.status,
    appliedAt: application.appliedAt,
    opportunity: application.opportunity
      ? {
          title: application.opportunity.title,
          type: application.opportunity.type,
          location: application.opportunity.location,
        }
      : null,
  };
}

function savedOpportunitySummary(saved) {
  return {
    id: String(saved._id),
    savedAt: saved.createdAt,
    opportunity: saved.opportunity
      ? {
          title: saved.opportunity.title,
          type: saved.opportunity.type,
          location: saved.opportunity.location,
          workMode: saved.opportunity.workMode,
          company: saved.opportunity.company
            ? { name: saved.opportunity.company.companyName }
            : null,
        }
      : null,
  };
}

export function createStudentController({
  StudentProfile,
  SavedOpportunity,
  Application,
}) {
  return {
    async getProfile(req, res, next) {
      try {
        const profile = await StudentProfile.findOne({ user: req.user.id })
          .select("-__v")
          .lean();
        return res.status(200).json({
          success: true,
          data: {
            user: {
              id: req.user.id,
              name: req.user.name,
              email: req.user.email,
            },
            profile: profileDocument(profile),
          },
        });
      } catch (error) {
        return next(error);
      }
    },

    async updateProfile(req, res, next) {
      const validationError = validateStudentProfileUpdate(req.body);
      if (validationError) {
        return res.status(400).json({ success: false, message: validationError });
      }

      try {
        const profile = await StudentProfile.findOneAndUpdate(
          { user: req.user.id },
          { $set: req.body, $setOnInsert: { user: req.user.id } },
          {
            new: true,
            upsert: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          }
        )
          .select("-__v")
          .lean();

        return res.status(200).json({
          success: true,
          data: { profile: profileDocument(profile) },
        });
      } catch (error) {
        return next(error);
      }
    },

    async getDashboard(req, res, next) {
      try {
        const studentId = new mongoose.Types.ObjectId(req.user.id);
        const [profile, savedCount, savedItems, applicationCounts, applications] =
          await Promise.all([
            StudentProfile.findOne({ user: req.user.id }).lean(),
            SavedOpportunity.countDocuments({ student: studentId }),
            makeQuery(
              SavedOpportunity,
              { student: studentId },
              null,
              {
                path: "opportunity",
                select: "title type location workMode company",
                populate: { path: "company", select: "companyName" },
              }
            ),
            Application.aggregate([
              { $match: { student: studentId } },
              { $group: { _id: "$status", count: { $sum: 1 } } },
            ]),
            makeQuery(
              Application,
              { student: studentId },
              "status appliedAt opportunity",
              {
                path: "opportunity",
                select: "title type location",
              }
            ),
          ]);
        const countsByStatus = Object.fromEntries(
          applicationCounts.map(({ _id, count }) => [_id, count])
        );

        return res.status(200).json({
          success: true,
          data: {
            user: {
              id: req.user.id,
              name: req.user.name,
              email: req.user.email,
            },
            profileCompletion: profileCompletion(req.user, profile),
            savedOpportunities: {
              count: savedCount,
              recent: savedItems.map(savedOpportunitySummary),
            },
            applications: {
              total: applicationStatuses.reduce(
                (total, status) => total + (countsByStatus[status] || 0),
                0
              ),
              byStatus: Object.fromEntries(
                applicationStatuses.map((status) => [
                  status,
                  countsByStatus[status] || 0,
                ])
              ),
              recent: applications.map(applicationSummary),
            },
          },
        });
      } catch (error) {
        return next(error);
      }
    },
  };
}
