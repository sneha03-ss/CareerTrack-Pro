import {
  validateCompanyProfile,
  validateOpportunity,
  validateApplicationStatus,
} from "../utils/recruiterValidation.js";
import mongoose from "mongoose";

function safeCompanyProfile(profile) {
  if (!profile) return null;
  const value =
    typeof profile.toObject === "function" ? profile.toObject() : profile;
  const { user, __v, ...company } = value;
  return company;
}

function safeOpportunity(opportunity) {
  if (!opportunity) return null;
  const value =
    typeof opportunity.toObject === "function"
      ? opportunity.toObject()
      : opportunity;
  const { recruiter, __v, ...safeValue } = value;
  return safeValue;
}

export function createRecruiterController({
  CompanyProfile,
  Opportunity,
  Application,
  StudentProfile,
}) {
  return {
    async getCompanyProfile(req, res, next) {
      try {
        const company = await CompanyProfile.findOne({ user: req.user.id })
          .select("-__v")
          .lean();
        return res.status(200).json({
          success: true,
          data: { company: safeCompanyProfile(company) },
        });
      } catch (error) {
        return next(error);
      }
    },

    async saveCompanyProfile(req, res, next) {
      const validationError = validateCompanyProfile(req.body);
      if (validationError) {
        return res.status(400).json({ success: false, message: validationError });
      }

      try {
        const current = await CompanyProfile.findOne({ user: req.user.id })
          .select("_id companyName")
          .lean();
        if (!current && !req.body.companyName?.trim()) {
          return res.status(400).json({
            success: false,
            message: "Company name is required to create a company profile.",
          });
        }

        const company = await CompanyProfile.findOneAndUpdate(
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
          data: { company: safeCompanyProfile(company) },
        });
      } catch (error) {
        return next(error);
      }
    },

    async listOpportunities(req, res, next) {
      try {
        const opportunities = await Opportunity.find({ recruiter: req.user.id })
          .sort({ createdAt: -1 })
          .select("-recruiter -__v")
          .lean();
        return res.status(200).json({
          success: true,
          data: { opportunities: opportunities.map(safeOpportunity) },
        });
      } catch (error) {
        return next(error);
      }
    },

    async createOpportunity(req, res, next) {
      const validationError = validateOpportunity(req.body);
      if (validationError) {
        return res.status(400).json({ success: false, message: validationError });
      }

      try {
        const company = await CompanyProfile.findOne({ user: req.user.id })
          .select("_id")
          .lean();
        if (!company) {
          return res.status(400).json({
            success: false,
            message: "Create a company profile before adding an opportunity.",
          });
        }
        const opportunity = await Opportunity.create({
          ...req.body,
          recruiter: req.user.id,
          company: company._id,
        });
        return res.status(201).json({
          success: true,
          data: { opportunity: safeOpportunity(opportunity) },
        });
      } catch (error) {
        return next(error);
      }
    },

    async updateOpportunity(req, res, next) {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({ success: false, message: "Opportunity not found." });
      }

      try {
        const existing = await Opportunity.findOne({
          _id: req.params.id,
          recruiter: req.user.id,
        }).lean();
        if (!existing) {
          return res.status(404).json({ success: false, message: "Opportunity not found." });
        }

        const patchValidationError = validateOpportunity(req.body, {
          partial: true,
          validateActiveDeadline: false,
        });
        if (patchValidationError) {
          return res.status(400).json({
            success: false,
            message: patchValidationError,
          });
        }

        const changes = { ...req.body };
        for (const field of ["compensation", "eligibility"]) {
          if (field in changes) {
            changes[field] = { ...(existing[field] || {}), ...changes[field] };
          }
        }

        const effectiveOpportunity = {};
        for (const field of [
          "title",
          "description",
          "type",
          "location",
          "workMode",
          "compensation",
          "requiredSkills",
          "eligibility",
          "applicationDeadline",
          "status",
        ]) {
          if (existing[field] !== undefined) {
            effectiveOpportunity[field] =
              field === "applicationDeadline" && existing[field] instanceof Date
                ? existing[field].toISOString()
                : existing[field];
          }
        }
        Object.assign(effectiveOpportunity, changes);

        const validationError = validateOpportunity(effectiveOpportunity, {
          partial: true,
        });
        if (validationError) {
          return res.status(400).json({ success: false, message: validationError });
        }

        const opportunity = await Opportunity.findOneAndUpdate(
          { _id: req.params.id, recruiter: req.user.id },
          { $set: changes },
          { new: true, runValidators: true }
        )
          .select("-recruiter -__v")
          .lean();
        return res.status(200).json({
          success: true,
          data: { opportunity: safeOpportunity(opportunity) },
        });
      } catch (error) {
        return next(error);
      }
    },

    async deleteOpportunity(req, res, next) {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({ success: false, message: "Opportunity not found." });
      }

      try {
        const filter = { _id: req.params.id, recruiter: req.user.id };
        const opportunity = await Opportunity.findOne(filter).select("_id").lean();
        if (!opportunity) {
          return res.status(404).json({ success: false, message: "Opportunity not found." });
        }
        if (await Application.exists({ opportunity: opportunity._id })) {
          return res.status(409).json({
            success: false,
            message: "This opportunity has applications and cannot be deleted. Close it instead.",
          });
        }
        await Opportunity.deleteOne(filter);
        return res.status(200).json({
          success: true,
          message: "Opportunity deleted.",
        });
      } catch (error) {
        return next(error);
      }
    },

    async listApplications(req, res, next) {
      try {
        const opportunities = await Opportunity.find({ recruiter: req.user.id })
          .select("_id")
          .lean();
        const opportunityIds = opportunities.map(({ _id }) => _id);
        if (!opportunityIds.length) {
          return res.status(200).json({
            success: true,
            data: { applications: [] },
          });
        }

        const applications = await Application.find({
          opportunity: { $in: opportunityIds },
        })
          .sort({ appliedAt: -1 })
          .select("status appliedAt statusHistory student opportunity")
          .populate({ path: "student", select: "name" })
          .populate({ path: "opportunity", select: "title" })
          .lean();
        const studentIds = applications
          .map(({ student }) => student?._id)
          .filter(Boolean);
        const profiles = await StudentProfile.find({ user: { $in: studentIds } })
          .select("user education skills resumeUrl")
          .lean();
        const profilesByStudent = new Map(
          profiles.map((profile) => [profile.user.toString(), profile])
        );
        const safeApplications = applications.map((application) => {
          const studentProfile = application.student?._id
            ? profilesByStudent.get(application.student._id.toString())
            : null;
          return {
            id: application._id,
            status: application.status,
            appliedAt: application.appliedAt,
            statusHistory: (application.statusHistory || []).map(
              ({ status, changedAt }) => ({ status, changedAt })
            ),
            student: application.student
              ? {
                  id: application.student._id,
                  name: application.student.name,
                  profile: studentProfile
                    ? {
                        education: studentProfile.education,
                        skills: studentProfile.skills,
                        resumeUrl: studentProfile.resumeUrl,
                      }
                    : null,
                }
              : null,
            opportunity: application.opportunity
              ? {
                  id: application.opportunity._id,
                  title: application.opportunity.title,
                }
              : null,
          };
        });
        return res.status(200).json({
          success: true,
          data: { applications: safeApplications },
        });
      } catch (error) {
        return next(error);
      }
    },

    async updateApplicationStatus(req, res, next) {
      const validationError = validateApplicationStatus(req.body);
      if (validationError) {
        return res.status(400).json({ success: false, message: validationError });
      }
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({ success: false, message: "Application not found." });
      }

      try {
        const opportunities = await Opportunity.find({ recruiter: req.user.id })
          .select("_id")
          .lean();
        const opportunityIds = opportunities.map(({ _id }) => _id);
        const application = await Application.findOneAndUpdate(
          {
            _id: req.params.id,
            opportunity: { $in: opportunityIds },
          },
          {
            $set: { status: req.body.status },
            $push: {
              statusHistory: {
                status: req.body.status,
                changedAt: new Date(),
                changedBy: req.user.id,
              },
            },
          },
          { new: true, runValidators: true }
        )
          .select("status appliedAt statusHistory")
          .lean();
        if (!application) {
          return res.status(404).json({ success: false, message: "Application not found." });
        }
        return res.status(200).json({
          success: true,
          data: {
            application: {
              id: application._id,
              status: application.status,
              appliedAt: application.appliedAt,
              statusHistory: (application.statusHistory || []).map(
                ({ status, changedAt }) => ({ status, changedAt })
              ),
            },
          },
        });
      } catch (error) {
        return next(error);
      }
    },

    async getDashboard(req, res, next) {
      try {
        const [company, opportunities] = await Promise.all([
          CompanyProfile.findOne({ user: req.user.id }).select("-__v").lean(),
          Opportunity.find({ recruiter: req.user.id })
            .select("_id status")
            .lean(),
        ]);
        const opportunityIds = opportunities.map(({ _id }) => _id);
        const applications = opportunityIds.length
          ? await Application.aggregate([
              { $match: { opportunity: { $in: opportunityIds } } },
              { $group: { _id: "$status", count: { $sum: 1 } } },
            ])
          : [];
        const applicationsByStatus = Object.fromEntries(
          applications.map(({ _id, count }) => [_id, count])
        );
        return res.status(200).json({
          success: true,
          data: {
            recruiter: { id: req.user.id, name: req.user.name },
            company: safeCompanyProfile(company),
            opportunities: {
              total: opportunities.length,
              byStatus: opportunities.reduce(
                (counts, { status }) => ({
                  ...counts,
                  [status]: (counts[status] || 0) + 1,
                }),
                { draft: 0, active: 0, closed: 0 }
              ),
            },
            applications: {
              total: Object.values(applicationsByStatus).reduce(
                (total, count) => total + count,
                0
              ),
              byStatus: applicationsByStatus,
            },
          },
        });
      } catch (error) {
        return next(error);
      }
    },
  };
}
