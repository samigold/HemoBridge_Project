import { DonorModel } from "./model/donor.model";
import eventBus from "src/shared/events/event-bus";
import { DonorUserCreatedEvent, USER_EVENTS } from "src/shared/events/user.events";
import { DonorEntity } from "./donor.entity";
import { InternalServerError, NotFoundError, ValidationError } from "src/shared/errors";

// Days a donor must wait after a completed donation before giving again
export const DONATION_INTERVAL_DAYS = Number(process.env.DONATION_INTERVAL_DAYS) > 0
    ? Number(process.env.DONATION_INTERVAL_DAYS)
    : 90;

const DonorService = {
    create: async (userPayload: DonorUserCreatedEvent) => {
        await DonorModel.create({
            user_id: userPayload.user_id,
            first_name: userPayload.first_name,
            last_name: userPayload.last_name,
            phone_number: userPayload.phone_number,
            address: userPayload.address,
            blood_type: userPayload.blood_type,
            is_eligible: true,
            last_donation_date: null,
            next_eligible_date: null

        }).catch((error)=> {
            console.error("There was an error creating donor profile: ", error);
            throw new InternalServerError("There was an error creating donor profile");
        })

        return;
    },

    getByUserId: async (id:string)=> {
        const result = await DonorModel.findOne({ user_id: id })
        .catch((error)=> { throw error })
        
        if(!result) throw new NotFoundError("Donor profile not found");

        return DonorEntity.fromRecordToEntity(result)
    },

    // Throws unless the donor can give this blood type on the planned date
    assertCanDonate: async (userId: string, bloodType: string, plannedDate: Date)=> {
        const donor = await DonorModel.findOne({ user_id: userId });
        if(!donor) throw new NotFoundError("Donor profile not found");

        // Exact match only: completing a donation adds the requested type to the
        // facility's stock, so even a compatible type would be recorded wrongly
        if(donor.blood_type !== bloodType) {
            throw new ValidationError(`This donation is for ${bloodType} but your blood type is ${donor.blood_type}`);
        }

        if(!donor.is_eligible) throw new ValidationError("You are not currently eligible to donate");

        if(donor.next_eligible_date && plannedDate < donor.next_eligible_date) {
            throw new ValidationError(`You can donate again from ${donor.next_eligible_date.toISOString().slice(0, 10)}`);
        }

        return DonorEntity.fromRecordToEntity(donor);
    },

    // Starts the waiting period. Older schedules may hold the donor's user id instead of their profile id.
    recordDonation: async (donorId: string, donatedAt: Date)=> {
        const nextEligibleDate = new Date(donatedAt);
        nextEligibleDate.setUTCDate(nextEligibleDate.getUTCDate() + DONATION_INTERVAL_DAYS);
        nextEligibleDate.setUTCHours(0, 0, 0, 0); // eligible for the whole of that day

        await DonorModel.updateOne(
            { $or: [{ _id: donorId }, { user_id: donorId }] },
            { $set: { last_donation_date: donatedAt, next_eligible_date: nextEligibleDate } }
        ).catch((error)=> {
            console.error("There was an error recording the donor's donation: ", error);
            throw new InternalServerError("There was an error recording the donor's donation");
        });
    }
};

// Listen for the USER_EVENTS.CREATE,l   D event
// eventBus.on(USER_EVENTS.CREATED, DonorService.create);

eventBus.on(USER_EVENTS.CREATED, async (userPayload: DonorUserCreatedEvent) => {
    if (userPayload.role === "donor") { // Process only if the role is "donor"
        await DonorService.create(userPayload)
    }
});

export default DonorService;