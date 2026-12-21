import { PaginationUtils } from "src/shared/utils/pagination.utils";
import { DonationScheduleEntity } from "./donation-schedule.entity";
import { DonationScheduleModel } from "./model/donation-schedule.model";
import { InternalServerError, NotFoundError, ValidationError } from "src/shared/errors";
import { DonationScheduleCreator, DonationScheduleStatus } from "./model/donation-schedule.record";
import { DonorBloodTypes } from "src/modules/user/donor/model/donor.record";
import DonorService, { DONATION_INTERVAL_DAYS } from "src/modules/user/donor/donor.service";
import { BloodInventoryService } from "src/modules/health-care-facility/blood-inventory/blood-inventory.service";

export const DonationScheduleService = {
    create: async (scheduleData: Omit<DonationScheduleEntity, '_id' | 'id' | 'status' | 'createdAt' | 'updatedAt'>) => {
        const schedule = await DonationScheduleModel.create({
            donor_id: scheduleData.donorId,
            facility_id: scheduleData.facilityId,
            created_by: scheduleData.createdBy,
            blood_type: scheduleData.bloodType,
            units_requested: scheduleData.unitsRequested,
            preferred_date: scheduleData.preferredDate,
            additional_notes: scheduleData.additionalNotes,
            urgency_level: scheduleData.urgencyLevel?.toLowerCase() ?? "low"

        })
        .catch((error)=> {
            console.error("Error creating donation schedule: ", error);
            throw new InternalServerError("Failed to create donation schedule");
        })
        
        return DonationScheduleEntity.fromRecord(schedule);
    },

    findByFacilityId: async({ page = 1, facilityId, status, creator }: { facilityId: string, page: number, status?: DonationScheduleStatus, creator: boolean }) => {
        const pagination = PaginationUtils.calculatePage(page);
        
        let query:any = { created_by: DonationScheduleCreator.FACILITY_STAFF };
        query.facility_id = facilityId;
        if(status) query.status = status
        if(creator) query.created_by = DonationScheduleCreator.FACILITY_STAFF;
    console.log("he", query)
        const schedules = await DonationScheduleModel.find(query)
        .populate({
            path: 'donor_id',
            select: 'first_name last_name'
        })
        .skip(pagination.list_offset)
        .limit(pagination.results_per_page)
        .sort({ created_at: "desc" })
        .catch((error)=> {
            console.error("Error fetching facility donation schedules:", error);
            throw new InternalServerError("Failed to fetch donation schedules");
        });

        const total = await DonationScheduleModel.countDocuments(query);

        return {
            list: schedules.map(schedule => DonationScheduleEntity.fromRecord(schedule)),
            currentPage: page,
            totalPages: Math.ceil(total / pagination.results_per_page)
        };
    },

    findByDonorId: async({ page = 1, donorIds, bloodType, status, creator = false }: { donorIds: string[], bloodType?: DonorBloodTypes, page: number, status?: DonationScheduleStatus, creator: boolean}) => {
        const pagination = PaginationUtils.calculatePage(page);
        
        let query:any = { };
        if(status && Object.values(DonationScheduleStatus).includes(status)) query.status = status
        // if the client wants a list of pending schedules 
        // it translates to open facility requests of their blood type.
        // everything else is limited to their own schedules
        if(status === DonationScheduleStatus.PENDING && !creator) {
            query.created_by = DonationScheduleCreator.FACILITY_STAFF;
            if(bloodType) query.blood_type = bloodType;
        } else {
            query.donor_id = { $in: donorIds };
            if(creator) query.created_by = DonationScheduleCreator.DONOR;
        }

        const schedules = await DonationScheduleModel.find(query)
            .populate({
                path: 'donor_id',
                select: 'first_name last_name'
            })
            .populate({
                path: 'facility_id',
                select: 'name address operational_hours blood_types'
            })
            .skip(pagination.list_offset)
            .limit(pagination.results_per_page)
            .sort({ created_at: "desc" })
            .catch((error)=> {
                console.error("Error fetching donor donation schedules:", error);
                throw new InternalServerError("Failed to fetch donation schedules");
            });

        const total = await DonationScheduleModel.countDocuments(query);

        return {
            list: schedules.map(schedule => DonationScheduleEntity.fromRecord(schedule)),
            currentPage: page,
            totalPages: Math.ceil(total / pagination.results_per_page)
        };
    },

    findById: async(id: string) => {
        const schedule = await DonationScheduleModel.findById(id)
        .populate({
            path: 'donor_id',
            select: 'first_name last_name'
        })
        .catch((error)=> {
            console.error("Error fetching donor donation schedule by id:", error);
            throw new InternalServerError("Failed to fetch donation schedule by id");
        });

        if(!schedule) return null

        return DonationScheduleEntity.fromRecord(schedule);
    },

    // The raw ids linked to a schedule, for access checks. findById can't be used
    // for this because it replaces donor_id with the donor's name.
    findOwnership: async(id: string) => {
        const schedule = await DonationScheduleModel.findById(id)
        .select('donor_id facility_id')
        .catch((error)=> {
            console.error("Error fetching donation schedule by id:", error);
            throw new InternalServerError("Failed to fetch donation schedule by id");
        });

        if(!schedule) throw new NotFoundError("Donation schedule not found");

        return {
            donorId: schedule.donor_id as string | undefined,
            facilityId: schedule.facility_id as string
        };
    },

    find: async({ creator, status, page, donorIds, bloodType, facilityId }: {creator: DonationScheduleCreator, status: DonationScheduleStatus, page: number, donorIds?: string[], bloodType?: DonorBloodTypes, facilityId?: string})=> {
        const pagination = PaginationUtils.calculatePage(page);
        
        let query:any = { created_by: creator };
        if(status && status.toString() !== 'undefined') query.status = status;
        if(donorIds) {
            query.$or = [{ donor_id: { $in: donorIds } }];
            // donors can also see open facility requests of their blood type
            if(bloodType) query.$or.push({
                status: DonationScheduleStatus.PENDING,
                created_by: DonationScheduleCreator.FACILITY_STAFF,
                blood_type: bloodType
            });
        }
        if(facilityId) query.facility_id = facilityId;

        const schedules = await DonationScheduleModel.find(query)
        .populate({
            path: 'donor_id',
            select: 'first_name last_name'
        })
        .populate({
            path: 'facility_id',
            select: 'name address operational_hours blood_types'
        })
        .skip(pagination.list_offset)
        .limit(pagination.results_per_page)
        .sort({ created_at: "desc" })
        .catch((error)=> {
            console.error("Error fetching donor donation schedules:", error);
            throw new InternalServerError("Failed to fetch donation schedules");
        });

        const total = await DonationScheduleModel.countDocuments(query);

        return {
            list: schedules.map(schedule => DonationScheduleEntity.fromRecord(schedule)),
            currentPage: page,
            totalPages: Math.ceil(total / pagination.results_per_page)
        };
    },

    // Throws if the donor already has a donation planned within one waiting period of this date
    assertNoNearbyBooking: async(donorIds: string[], plannedDate: Date)=> {
        const from = new Date(plannedDate);
        from.setUTCHours(0, 0, 0, 0);
        const until = new Date(from);
        from.setUTCDate(from.getUTCDate() - DONATION_INTERVAL_DAYS + 1);
        until.setUTCDate(until.getUTCDate() + DONATION_INTERVAL_DAYS);

        const nearby = await DonationScheduleModel.findOne({
            donor_id: { $in: donorIds },
            preferred_date: { $gte: from, $lt: until },
            $or: [
                // counts even if its date has passed: it may have happened and not been completed yet
                { status: DonationScheduleStatus.APPROVED },
                { status: DonationScheduleStatus.PENDING, preferred_date: { $gte: new Date() } }
            ]
        });

        if(nearby) {
            const date = nearby.preferred_date.toISOString().slice(0, 10);
            throw new ValidationError(`You already have a donation planned for ${date}. Cancel it first, or choose a date at least ${DONATION_INTERVAL_DAYS} days apart`);
        }
    },

    approveSchedule: async(scheduleId: string)=> {
        const schedule = await DonationScheduleModel.findById(scheduleId);
        
        if (!schedule) throw new NotFoundError('Donation schedule not found.');
    
        if (schedule.status !== DonationScheduleStatus.PENDING) {
          throw new ValidationError(`Cannot approve a donation schedule with status: ${schedule.status}`);
        }
        
        const filter = { _id: scheduleId }
        const updateObj = { status: DonationScheduleStatus.APPROVED }
        return await DonationScheduleModel.findByIdAndUpdate(filter, updateObj, { new: true })
        .catch((error)=> {
            console.error("There was an error approving donation schedule: ", error);
            throw new InternalServerError("");
        })
    },

    declineSchedule: async (scheduleId: string) => {
        const schedule = await DonationScheduleModel.findById(scheduleId);
      
        if (!schedule) throw new NotFoundError('Donation schedule not found.');
      
        // an approved schedule can still be cancelled, but a finished one is final
        if (schedule.status !== DonationScheduleStatus.PENDING && schedule.status !== DonationScheduleStatus.APPROVED) {
          throw new ValidationError(`Cannot decline a donation schedule with status: ${schedule.status}`);
        }
      
        const filter = { _id: scheduleId };
        const updateObj = { 
            status: schedule.status === DonationScheduleStatus.PENDING
                    ?   DonationScheduleStatus.REJECTED 
                    :   DonationScheduleStatus.CANCELLED
        };
      
        const updatedRecord = await DonationScheduleModel.findByIdAndUpdate(filter, updateObj, { new: true })
        .catch((error) => {
            console.error("There was an error declining donation schedule: ", error);
            throw new InternalServerError("");
        });
        
        if(!updatedRecord) throw new InternalServerError("");
        
        return DonationScheduleEntity.fromRecord(updatedRecord)
    },

    assignDonor: async(scheduleId: string, userId: string, preferredDate: Date)=> {
        const schedule = await DonationScheduleModel.findById(scheduleId)
        .catch((error)=> {
            console.error("There was an error assigning donor to this donation request : ", error);
            throw new InternalServerError("");
        })
        
        if (!schedule) throw new NotFoundError('Donation schedule not found.');
    
        if (schedule.status === DonationScheduleStatus.APPROVED) {
          throw new ValidationError(`Donation request already has a donor`);
        }
        
        // donors can only take up open requests from a facility, not another donor's booking
        if (schedule.status !== DonationScheduleStatus.PENDING || schedule.created_by !== DonationScheduleCreator.FACILITY_STAFF) {
          throw new ValidationError("This donation request is not open to donors");
        }

        // matching on status stops two donors from claiming the same request at once
        const filter = { _id: scheduleId, status: DonationScheduleStatus.PENDING }
        const updateObj = { 
            $set: {
                donor_id: userId, 
                preferred_date: preferredDate,
                status: DonationScheduleStatus.APPROVED
            }
        }

        const record =  await DonationScheduleModel.findOneAndUpdate(filter, updateObj, { new: true })
        .catch((error)=> {
            console.error("There was an error assigning donor to this donation request : ", error);
            throw new InternalServerError("");
        })

        if(!record) throw new ValidationError("Donation request already has a donor");

        return DonationScheduleEntity.fromRecord(record)
    },

    completeSchedule: async (scheduleId: string) => {
        const schedule = await DonationScheduleModel.findById(scheduleId);

        if (!schedule) throw new NotFoundError('Donation schedule not found.');

        if (schedule.status !== DonationScheduleStatus.APPROVED){
            throw new ValidationError(`Cannot complete a donation schedule with status: ${schedule.status}. Only Approved schedules can be completed.`);
        }

        // Done first so that if it fails the schedule isn't completed and can be retried
        if (schedule.donor_id) await DonorService.recordDonation(schedule.donor_id.toString(), new Date());

        const filter = { _id: scheduleId };
        const updateObj = { status: DonationScheduleStatus.COMPLETED };

        const updatedRecord = await DonationScheduleModel.findByIdAndUpdate(filter, updateObj, { new: true })
        .catch((error) => {
            console.error("There was an error completing donation schedule: ", error);
            throw new InternalServerError("Failed to complete donation schedule");
        });

        if(!updatedRecord) throw new InternalServerError("Failed to complete donation schedule");

        //update Blood inventory
        try {
            // Find the blood inventory record for the facility and blood type
            const inventoryRecord = await BloodInventoryService.findByFacilityIdAndBloodType(
                schedule.facility_id.toString(),
                schedule.blood_type
            );

            if(inventoryRecord) {
                //Update existing blood inventory record
                await BloodInventoryService.updateInventory({
                    id: inventoryRecord.id,
                    facilityId: schedule.facility_id.toString(),
                    bloodType: schedule.blood_type,
                    unitsAvailable: inventoryRecord.unitsAvailable + schedule.units_requested
                });
            } else {
                //Create new blood inventory record
                await BloodInventoryService.create({
                    facilityId: schedule.facility_id.toString(),
                    bloodType: schedule.blood_type,
                    unitsAvailable: schedule.units_requested
                });
            }
        } catch (error) {
            console.error("Error updating blood inventory: ", error);
        }

        return DonationScheduleEntity.fromRecord(updatedRecord);

    }
}