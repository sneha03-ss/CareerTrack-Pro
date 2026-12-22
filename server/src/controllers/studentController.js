import mongoose from "mongoose";
import Opportunity from "../models/Opportunity.js";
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

function validateOpportunityFilters(query) {
  const limits = { title: 160, location: 160, skill: 80 };
  for (const [field, value] of Object.entries(query)) {
    if (!Object.prototype.hasOwnProperty.call(limits, field)) {
      return "Only title, location, and skill filters are supported.";
    }
    if (typeof value !== "string" || value.length > limits[field]) {
      return `${field} filter must be text of ${limits[field]} characters or fewer.`;
    }
  }
  return null;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function publicOpportunity(opportunity) {
  if (!opportunity) return null;
  return {
    id: String(opportunity._id),
    title: opportunity.title,
    description: opportunity.description,
    type: opportunity.type,
    location: opportunity.location,
    workMode: opportunity.workMode,
    compensation: opportunity.compensation,
    requiredSkills: opportunity.requiredSkills || [],
    eligibility: opportunity.eligibility || {},
    applicationDeadline: opportunity.applicationDeadline,
    company: opportunity.company
      ? {
          name: opportunity.company.companyName,
          location: opportunity.company.location,
          website: opportunity.company.website,
          logoUrl: opportunity.company.logoUrl,
        }
      : null,
  };
}

function publicApplication(application) {
  return {
    id: String(application._id),
    status: application.status,
    appliedAt: application.appliedAt,
    opportunity: application.opportunity
      ? {
          id: String(application.opportunity._id),
          title: application.opportunity.title,
          type: application.opportunity.type,
          location: application.opportunity.location,
          workMode: application.opportunity.workMode,
          company: application.opportunity.company
            ? { name: application.opportunity.company.companyName }
            : null,
        }
      : null,
  };
}

function isDuplicateApplicationError(error) {
  return (
    error?.code === 11000 &&
    (!error.keyPattern ||
      (error.keyPattern.student && error.keyPattern.opportunity))
  );
}

export function createStudentController({
  StudentProfile,
  SavedOpportunity,
  Application,
  OpportunityModel = Opportunity,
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

    async listOpportunities(req, res, next) {
      const validationError = validateOpportunityFilters(req.query);
      if (validationError) {
        return res.status(400).json({ success: false, message: validationError });
      }

      try {
        const filter = {
          status: "active",
          applicationDeadline: { $gt: new Date() },
        };
        for (const field of ["title", "location", "skill"]) {
          const value = req.query[field]?.trim();
          if (!value) continue;
          const matcher = new RegExp(escapeRegExp(value), "i");
          if (field === "skill") filter["requiredSkills.name"] = matcher;
          else filter[field] = matcher;
        }

        const opportunities = await OpportunityModel.find(filter)
          .sort({ createdAt: -1 })
          .select(
            "title description type location workMode compensation requiredSkills eligibility applicationDeadline company"
          )
          .populate({ path: "company", select: "companyName location website logoUrl" })
          .lean();
        return res.status(200).json({
          success: true,
          data: { opportunities: opportunities.map(publicOpportunity) },
        });
      } catch (error) {
        return next(error);
      }
    },

    async getOpportunity(req, res, next) {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({
          success: false,
          message: "Opportunity not found or no longer accepting applications.",
        });
      }

      try {
        const opportunity = await OpportunityModel.findOne({
          _id: req.params.id,
          status: "active",
          applicationDeadline: { $gt: new Date() },
        })
          .select(
            "title description type location workMode compensation requiredSkills eligibility applicationDeadline company"
          )
          .populate({ path: "company", select: "companyName location website logoUrl" })
          .lean();
        if (!opportunity) {
          return res.status(404).json({
            success: false,
            message: "Opportunity not found or no longer accepting applications.",
          });
        }

        return res.status(200).json({
          success: true,
          data: { opportunity: publicOpportunity(opportunity) },
        });
      } catch (error) {
        return next(error);
      }
    },

    async listApplications(req, res, next) {
      try {
        const applications = await Application.find({ student: req.user.id })
          .sort({ appliedAt: -1 })
          .select("status appliedAt opportunity")
          .populate({
            path: "opportunity",
            select: "title type location workMode company",
            populate: { path: "company", select: "companyName" },
          })
          .lean();
        return res.status(200).json({
          success: true,
          data: { applications: applications.map(publicApplication) },
        });
      } catch (error) {
        return next(error);
      }
    },

    async applyToOpportunity(req, res, next) {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({
          success: false,
          message: "Opportunity not found or no longer accepting applications.",
        });
      }

      try {
        const opportunity = await OpportunityModel.findOne({
          _id: req.params.id,
          status: "active",
          applicationDeadline: { $gt: new Date() },
        })
          .select("_id")
          .lean();
        if (!opportunity) {
          return res.status(404).json({
            success: false,
            message: "Opportunity not found or no longer accepting applications.",
          });
        }

        const applicationFilter = {
          student: req.user.id,
          opportunity: opportunity._id,
        };
        if (await Application.exists(applicationFilter)) {
          return res.status(409).json({
            success: false,
            message: "You have already applied to this opportunity.",
          });
        }

        const appliedAt = new Date();
        const application = await Application.create({
          ...applicationFilter,
          status: "Applied",
          appliedAt,
          statusHistory: [{
            status: "Applied",
            changedAt: appliedAt,
            changedBy: req.user.id,
          }],
        });
        return res.status(201).json({
          success: true,
          message: "Your application was submitted.",
          data: {
            application: {
              id: String(application._id),
              status: application.status,
              appliedAt: application.appliedAt,
              opportunity: { id: String(opportunity._id) },
            },
          },
        });
      } catch (error) {
        if (isDuplicateApplicationError(error)) {
          return res.status(409).json({
            success: false,
            message: "You have already applied to this opportunity.",
          });
        }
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
