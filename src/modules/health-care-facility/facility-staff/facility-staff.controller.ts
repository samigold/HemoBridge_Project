import { Request, Response } from "express";
import { FacilityStaffService } from "./facility-staff.service";
import { InternalServerError, NotFoundError, ValidationError } from "src/shared/errors";
import { USER_ROLE } from "src/shared/constants/user-role.enum";
import { FacilityService } from "../base/facility.service";

export const FacilityStaffController = {
    fetch: async(req: Request, res: Response)=> {

        const page = Number(req.query.page ?? 1);
        let { facilityId } = req.params;

        if(!Number.isInteger(page) || page < 1) throw new ValidationError("Page must be a positive whole number");

        // staff can only see their own facility, which is also the default for GET /facility/staff
        if(req.user!.role === USER_ROLE.FACILITY_STAFF) {
            if(facilityId) await FacilityStaffService.assertBelongsToFacility(req.user!.id, facilityId);
            else facilityId = (await FacilityStaffService.getByUserId(req.user!.id)).facilityId;
        }

        if(!facilityId) throw new ValidationError("Facility id required to fetch this list");

        const foundFacility = await FacilityService.findById(facilityId)
        .catch(()=> {
            throw new InternalServerError("There was an error fetching health care facility list");
        })

        if(!foundFacility) throw new NotFoundError("Invalid facility id");

        const foundPaginatedResults = await FacilityStaffService.findPaginated(facilityId, page)
        .catch((error)=> {
            console.error("There was an error fetching health care facility list: ", error);
            throw new InternalServerError("There was an error fetching health care facility list");
        })

        res.status(200).json({
            success: true,
            message: "Health care facility staffs retrieved successfully",
            data: foundPaginatedResults
        });
    },
}