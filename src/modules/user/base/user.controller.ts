import { Request, Response } from "express";
import { UserService } from "./user.service";
import eventBus from "src/shared/events/event-bus";
import { USER_EVENTS } from "src/shared/events/user.events";
import { USER_ROLE } from "src/shared/constants/user-role.enum";
import { ConflictError, InternalServerError, NotFoundError, ValidationError } from "src/shared/errors";
import { DonorBloodTypes } from "../donor/model/donor.record";
import { FacilityService } from "src/modules/health-care-facility/base/facility.service";
import { FacilityStaffService } from "src/modules/health-care-facility/facility-staff/facility-staff.service";
import { SessionService } from "../auth/session/session.service";

export const UserController = {
    registerDonor: async (req: Request, res: Response) => {

        const { firstName, lastName, email, password, phoneNumber, bloodType, address } = req.body;

        if (!firstName || !lastName || !email || !password || !phoneNumber || !bloodType || !address) {
            throw new ValidationError('All fields are required');
        }

        if(!Object.values(DonorBloodTypes).includes(bloodType)) {
            throw new ValidationError("Invalid blood type. Accepted values are: A+, A-, B+, B-, AB+, AB-, O+, O-")
        }

        const result = await UserService.fetchByEmail(email)
        .catch((error)=> {
            if(error.statusCode !== 404)
            throw new InternalServerError('There was an error creating donor, please try again');
        })

        if(result) throw new ConflictError('Email already exist, please choose a new one, or reset your password');

        const createdUserEntity = await UserService.create({
            email,
            password,
            phone_number: phoneNumber,
            role: USER_ROLE.DONOR

        }).catch(()=> {
            throw new InternalServerError('There was an error creating donor, please try again');
        })

        eventBus.emit(USER_EVENTS.CREATED, {
            user_id: createdUserEntity.id,
            first_name: firstName,
            last_name: lastName,
            blood_type: bloodType,
            address: address,
            phone_number: phoneNumber,
            role: USER_ROLE.DONOR,
        });

        delete createdUserEntity.passwordHash

        await authenticateUser(createdUserEntity.id, res)
        .catch(()=> { throw new InternalServerError("") })
        
        res.status(201).json({
            success: true,
            message: "New donor user created successfully",
            user: createdUserEntity
        });
    },

    registerCareGiver: async (req: Request, res: Response) => {

        const { firstName, lastName, email, password, phoneNumber, address } = req.body;

        if (!firstName || !lastName || !email || !password || !phoneNumber || !address) {
            throw new ValidationError('All fields are required');
        }

        const result = await UserService.fetchByEmail(email)
        .catch(()=> {
            throw new InternalServerError('There was an error creating care giver, please try again');
        })

        if(result) throw new ConflictError('Email already exist, please choose a new one, or reset your password');

        const createdUserEntity = await UserService.create({
            email,
            password,
            phone_number: phoneNumber,
            role: USER_ROLE.CARE_GIVER
        })
        .catch(()=> {
            throw new Error('Invalid caregiver data. Error creating caregiver');
        })

        eventBus.emit(USER_EVENTS.CREATED, {
            user_id: createdUserEntity.id,
            first_name: firstName,
            last_name: lastName,
            phone_number: phoneNumber,
            address: address,
            role: USER_ROLE.CARE_GIVER,
        });

        delete createdUserEntity.passwordHash

        await authenticateUser(createdUserEntity.id, res)
        .catch(()=> { throw new InternalServerError("") })

        res.status(201).json({
            success: true,
            message: "New care giver user created successfully"
        });
    },

    registerFacilityStaff: async (req: Request, res: Response) => {

        const { facilityId, firstName, lastName, email, password, phoneNumber, address } = req.body;

        if (!facilityId || !firstName || !lastName || !email || !password || !phoneNumber || !address) {
            throw new ValidationError('All fields are required');
        }

        // staff can only add colleagues to their own facility, admins can add staff to any
        if(req.user!.role === USER_ROLE.FACILITY_STAFF) {
            await FacilityStaffService.assertBelongsToFacility(req.user!.id, facilityId);
        }

        const foundFacility = await FacilityService.findById(facilityId)
        .catch(()=> {
            throw new InternalServerError("There was an error fetching health care facility list");
        })

        if(!foundFacility) throw new NotFoundError("Invalid facility id");

        const result = await UserService.fetchByEmail(email)
        .catch(()=> {
            throw new InternalServerError('There was an error creating facility staff, please try again');
        })

        if(result) throw new ConflictError('Email already exist, please choose a new one, or reset your password');

        const createdUserEntity = await UserService.create({
            email,
            password,
            phone_number: phoneNumber,
            role: USER_ROLE.FACILITY_STAFF

        }).catch(()=> {
            throw new InternalServerError("There was an error creating a new user");
        })

        eventBus.emit(USER_EVENTS.CREATED, {
            user_id: createdUserEntity.id,
            facility_id: facilityId,
            first_name: firstName,
            last_name: lastName,
            address: address,
            phone_number: phoneNumber,
            role: USER_ROLE.FACILITY_STAFF,
        });
        
        delete createdUserEntity.passwordHash

        res.status(201).json({
            success: true,
            message: "New facility staff user created successfully",
            user: createdUserEntity
        });
    },

    registerAdmin: async (req: Request, res: Response) => {

        const { firstName, lastName, email, password } = req.body;

        if (!firstName || !lastName || !email || !password) {
            res.status(400);
            throw new Error('All fields are required');
        }

        const result = await UserService.fetchByEmail(email)
        .catch(()=> {
            throw new InternalServerError('There was an error creating admin, please try again');
        })

        if(result) throw new ConflictError('Email already exist, please choose a new one, or reset your password');

        const createdUserEntity = await UserService.create({
            email,
            password,
            role: USER_ROLE.ADMIN

        }).catch(()=> {
            throw new InternalServerError('There was an error creating admin, please try again');
        })

        eventBus.emit(USER_EVENTS.CREATED, {
            user_id: createdUserEntity.id,
            first_name: firstName,
            last_name: lastName,
            role: USER_ROLE.ADMIN,
        });
        
        delete createdUserEntity.passwordHash

        res.status(201).json({
            success: true,
            message: "New admin user created successfully"
        });
    },
}

async function authenticateUser(userId: string, res: Response) {
    const newSession = await SessionService.add(userId)
    .catch(()=> { throw new InternalServerError("") })
    
    if(!newSession) throw new NotFoundError("Invalid email and password match");
                
    res.cookie('session-id', newSession.accessToken, { httpOnly: true });
}

