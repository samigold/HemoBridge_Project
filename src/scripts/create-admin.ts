// Creates an admin account. Admins can only be registered by another admin,
// so this is how the first one is made:
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... ADMIN_FIRST_NAME=... ADMIN_LAST_NAME=... npm run create-admin
import "dotenv/config";
import mongoose from "mongoose";
import { UserService } from "src/modules/user/base/user.service";
import { ProfileService } from "src/modules/user/profile/profile.service";
import { USER_ROLE } from "src/shared/constants/user-role.enum";

async function main() {
    const { MONGO_URI, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FIRST_NAME, ADMIN_LAST_NAME } = process.env;

    if (!MONGO_URI || !ADMIN_EMAIL || !ADMIN_PASSWORD || !ADMIN_FIRST_NAME || !ADMIN_LAST_NAME) {
        throw new Error("MONGO_URI, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FIRST_NAME and ADMIN_LAST_NAME are required");
    }

    await mongoose.connect(MONGO_URI);

    if (await UserService.fetchByEmail(ADMIN_EMAIL)) throw new Error("That email is already registered");

    const user = await UserService.create({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: USER_ROLE.ADMIN });
    await ProfileService.createAdminProfile({
        user_id: user.id,
        first_name: ADMIN_FIRST_NAME,
        last_name: ADMIN_LAST_NAME
    });

    console.log("Admin account created");
}

main()
    .catch((error) => {
        console.error("Could not create admin:", error.message);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
