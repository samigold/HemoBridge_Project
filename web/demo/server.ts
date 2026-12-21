// A stand-in for the API that keeps made-up data in the page, so the site can be
// tried without a server. The rules and messages follow the ones in src/modules.
import { BLOOD_TYPES, type BloodType, type Role, type Status } from "../src/api";

interface User { id: string; email: string; password: string; role: Role; firstName: string; lastName: string; phoneNumber: string; bloodType?: BloodType; facilityId?: string; lastDonationDate?: string; nextEligibleDate?: string }
interface Facility { id: string; name: string; address: string; operationalHours: string }
interface Stock { id: string; facilityId: string; bloodType: BloodType; unitsAvailable: number }
interface Schedule { id: string; donor?: string; facility: string; createdBy: "donor" | "facility_staff"; bloodType: BloodType; unitsRequested: number; additionalNotes?: string; preferredDate: string; urgencyLevel: "high" | "medium" | "low"; status: Status }

const WAIT_DAYS = 90;
const DAY = 86_400_000;
let nextId = 1;
const id = () => String(nextId++);
const at = (days: number, hour: number) => {
  const date = new Date(Date.now() + days * DAY);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

class Refused extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const facilities: Facility[] = [
  { id: id(), name: "Palm Avenue Hospital", address: "14 Palm Avenue, Ibadan", operationalHours: "8 AM - 5 PM" },
  { id: id(), name: "Eastgate Blood Bank", address: "3 Eastgate Road, Lagos", operationalHours: "7 AM - 7 PM" },
  { id: id(), name: "Lakeside Clinic", address: "22 Lakeside Close, Abuja", operationalHours: "9 AM - 4 PM" },
];
const [palm, eastgate, lakeside] = facilities;

const person = (role: Role, firstName: string, lastName: string, more: Partial<User> = {}): User => ({
  id: id(), role, firstName, lastName, email: `${firstName}@example.com`.toLowerCase(), password: "demo", phoneNumber: "0800 000 0000", ...more,
});
const users: User[] = [
  person("donor", "Tunde", "Okafor", { bloodType: "O+" }),
  person("facility_staff", "Bisi", "Adeyemi", { facilityId: palm.id }),
  person("admin", "Ada", "Nwosu"),
  person("donor", "Ngozi", "Eze", { bloodType: "A-" }),
  person("donor", "Musa", "Bello", { bloodType: "O+" }),
  person("facility_staff", "Kemi", "Balogun", { facilityId: palm.id }),
  person("facility_staff", "Femi", "Ojo", { facilityId: eastgate.id }),
  person("facility_staff", "Zainab", "Sani", { facilityId: lakeside.id }),
];

const stock: Stock[] = ([
  [palm, "O+", 1], [palm, "A+", 12], [palm, "B+", 8], [palm, "O-", 0], [palm, "A-", 4], [palm, "AB+", 5],
  [eastgate, "O+", 5], [eastgate, "A+", 9], [eastgate, "O-", 2], [lakeside, "O+", 11], [lakeside, "B+", 3],
] as [Facility, BloodType, number][]).map(([facility, bloodType, unitsAvailable]) => ({ id: id(), facilityId: facility.id, bloodType, unitsAvailable }));

// newest first, as the API lists them
const schedules: Schedule[] = [
  { id: id(), facility: palm.id, createdBy: "facility_staff", bloodType: "O+", unitsRequested: 3, urgencyLevel: "high", preferredDate: at(1, 9), status: "PENDING", additionalNotes: "Ask for the donor desk by the main gate" },
  { id: id(), facility: eastgate.id, createdBy: "facility_staff", bloodType: "O+", unitsRequested: 2, urgencyLevel: "medium", preferredDate: at(3, 11), status: "PENDING" },
  { id: id(), facility: palm.id, createdBy: "facility_staff", bloodType: "O-", unitsRequested: 2, urgencyLevel: "medium", preferredDate: at(4, 10), status: "PENDING" },
  { id: id(), donor: users[3].id, facility: palm.id, createdBy: "donor", bloodType: "A-", unitsRequested: 1, urgencyLevel: "low", preferredDate: at(2, 10), status: "PENDING", additionalNotes: "I can also come in the afternoon" },
  { id: id(), donor: users[4].id, facility: palm.id, createdBy: "donor", bloodType: "O+", unitsRequested: 1, urgencyLevel: "low", preferredDate: at(5, 14), status: "APPROVED" },
];

let signedIn: User | null = null;
/** Used by the bar at the top of the demo to switch between the sample accounts. */
export function signInAs(role: Role | null) {
  signedIn = users.find((user) => user.role === role) ?? null;
}

const me = (...roles: Role[]) => {
  if (!signedIn) throw new Refused(401, "Please log in to continue");
  if (roles.length && !roles.includes(signedIn.role)) throw new Refused(403, "You do not have access to this");
  return signedIn;
};
const ownFacility = (facilityId: string) => {
  const user = me("facility_staff", "admin");
  if (user.role !== "admin" && user.facilityId !== facilityId) throw new Refused(403, "You do not have access to this facility");
  return user;
};
const paged = <T,>(list: T[], page: string | null) => {
  const currentPage = Math.max(1, Number(page) || 1);
  return { data: { list: list.slice((currentPage - 1) * 10, currentPage * 10), currentPage, totalPages: Math.ceil(list.length / 10) } };
};
const shown = (s: Schedule) => {
  const donor = users.find((u) => u.id === s.donor);
  const facility = facilities.find((f) => f.id === s.facility)!;
  return { ...s, donorId: donor && { firstName: donor.firstName, lastName: donor.lastName }, facilityId: facility };
};
const profile = (u: User) => ({
  ...u, password: undefined,
  facilityName: facilities.find((f) => f.id === u.facilityId)?.name,
  isEligible: u.role === "donor" ? !u.nextEligibleDate || new Date(u.nextEligibleDate) <= new Date() : undefined,
});
const futureDate = (value: string) => {
  const date = new Date(value);
  date.setMinutes(0, 0, 0);
  if (isNaN(date.getTime())) throw new Refused(422, "Required fields missing");
  if (date <= new Date()) throw new Refused(422, "Preferred date must be in the future");
  return date;
};
const assertCanDonate = (donor: User, bloodType: BloodType, date: Date) => {
  if (donor.bloodType !== bloodType) throw new Refused(422, `This donation is for ${bloodType} but your blood type is ${donor.bloodType}`);
  if (donor.nextEligibleDate && date < new Date(donor.nextEligibleDate)) throw new Refused(422, `You can donate again from ${donor.nextEligibleDate.slice(0, 10)}`);
  const clash = schedules.find((s) =>
    s.donor === donor.id && (s.status === "APPROVED" || (s.status === "PENDING" && s.createdBy === "donor")) &&
    Math.abs(new Date(s.preferredDate).getTime() - date.getTime()) < WAIT_DAYS * DAY);
  if (clash) throw new Refused(422, `You already have a donation planned for ${clash.preferredDate.slice(0, 10)}. Cancel it first, or choose a date at least ${WAIT_DAYS} days apart`);
};
const addUser = (role: Role, body: any) => {
  const email = String(body.email).toLowerCase();
  if (users.some((u) => u.email === email)) throw new Refused(409, "Email already exist, please choose a new one, or reset your password");
  const user = person(role, body.firstName, body.lastName, { email, password: body.password, phoneNumber: body.phoneNumber, bloodType: body.bloodType, facilityId: body.facilityId });
  users.push(user);
  return user;
};

function answer(method: string, url: URL, body: any): unknown {
  const query = url.searchParams;
  const [area, a, b, c] = url.pathname.split("/").filter(Boolean);
  const route = `${method} ${area}`;

  if (route === "POST auth" && a === "logout") return void (signedIn = null);
  if (route === "POST auth") {
    const user = users.find((u) => u.email === String(body.email).toLowerCase() && u.password === body.password);
    if (!user) throw new Refused(404, "Invalid email and password match");
    signedIn = user;
    return { user: profile(user) };
  }
  if (route === "GET profile") return { data: profile(me()), role: me().role };

  if (route === "POST users") {
    if (b === "donor") return void (signedIn = addUser("donor", body));
    if (b === "facility-staff") return ownFacility(body.facilityId), void addUser("facility_staff", body);
    if (b === "admin") return me("admin"), void addUser("admin", body);
  }

  if (area === "facility") {
    if (method === "POST" && !a) {
      const facility = { id: id(), name: body.facilityName, address: body.address, operationalHours: body.operationalHours };
      addUser("facility_staff", { firstName: body.personnelFirstname, lastName: body.personnelLastname, email: body.personnelEmail, password: body.personnelPassword, phoneNumber: body.personnelPhoneNumber, facilityId: facility.id });
      facilities.push(facility);
      return;
    }
    if (b === "staff") return ownFacility(a), paged(users.filter((u) => u.facilityId === a).map(profile), query.get("page"));
    if (b === "inventory") {
      if (method === "GET") return me(), { data: stock.filter((s) => s.facilityId === a) };
      ownFacility(a);
      if (!Number.isInteger(body.unitsAvailable) || body.unitsAvailable < 0) throw new Refused(422, "Invalid units available provided");
      const record = stock.find((s) => s.facilityId === a && s.bloodType === body.bloodType);
      if (method === "PUT" && record?.id === c) return void (record.unitsAvailable = body.unitsAvailable);
      if (method === "POST" && !record) return void stock.push({ id: id(), facilityId: a, bloodType: body.bloodType, unitsAvailable: body.unitsAvailable });
      throw new Refused(422, "Inventory does not exist for the provided facility and blood type");
    }
    me();
    return paged(facilities.map((f) => ({
      ...f,
      bloodStock: Object.fromEntries(stock.filter((s) => s.facilityId === f.id).map((s) => [s.bloodType, { units: s.unitsAvailable, status: s.unitsAvailable <= 1 ? "critical" : s.unitsAvailable <= 6 ? "low" : "normal" }])),
    })), a);
  }

  if (area === "donation") {
    if (method === "GET" && b === "donor") {
      const user = me("donor");
      return paged(schedules.filter((s) => query.get("status") === "PENDING"
        ? s.status === "PENDING" && s.createdBy === "facility_staff" && s.bloodType === user.bloodType
        : s.donor === user.id).map(shown), query.get("page"));
    }
    if (method === "GET") {
      const user = me("facility_staff");
      return paged(schedules.filter((s) => s.facility === user.facilityId && s.createdBy === query.get("creator")).map(shown), query.get("page"));
    }
    if (method === "POST" && !b) {
      const user = me("donor", "facility_staff");
      const date = futureDate(body.preferredDate);
      if (!BLOOD_TYPES.includes(body.bloodType)) throw new Refused(422, "Required fields missing");
      const byDonor = user.role === "donor";
      if (byDonor) assertCanDonate(user, body.bloodType, date);
      return void schedules.unshift({
        id: id(), donor: byDonor ? user.id : undefined, facility: byDonor ? body.facilityId : user.facilityId!, createdBy: byDonor ? "donor" : "facility_staff",
        bloodType: body.bloodType, unitsRequested: body.unitsRequested ?? 1, additionalNotes: body.additionalNotes, preferredDate: date.toISOString(), urgencyLevel: body.urgencyLevel ?? "low", status: "PENDING",
      });
    }

    const schedule = schedules.find((s) => s.id === b);
    if (!schedule) throw new Refused(404, "Donation schedule not found");
    const user = me("donor", "facility_staff");
    if (c === "assign") {
      if (schedule.status === "APPROVED") throw new Refused(422, "Donation request already has a donor");
      if (schedule.status !== "PENDING" || schedule.createdBy !== "facility_staff") throw new Refused(422, "This donation request is not open to donors");
      const date = futureDate(body.preferredDate);
      assertCanDonate(user, schedule.bloodType, date);
      return void Object.assign(schedule, { donor: user.id, status: "APPROVED", preferredDate: date.toISOString() });
    }
    if (user.role === "donor" ? schedule.donor !== user.id : schedule.facility !== user.facilityId) throw new Refused(403, "You do not have access to this donation schedule");
    if (c === "decline") {
      if (schedule.status !== "PENDING" && schedule.status !== "APPROVED") throw new Refused(422, `Cannot decline a donation schedule with status: ${schedule.status}`);
      return void (schedule.status = schedule.status === "PENDING" ? "REJECTED" : "CANCELLED");
    }
    me("facility_staff");
    if (c === "approve") {
      if (schedule.status !== "PENDING") throw new Refused(422, `Cannot approve a donation schedule with status: ${schedule.status}`);
      return void (schedule.status = "APPROVED");
    }
    if (c === "complete") {
      if (schedule.status !== "APPROVED") throw new Refused(422, `Cannot complete a donation schedule with status: ${schedule.status}. Only Approved schedules can be completed.`);
      schedule.status = "COMPLETED";
      const record = stock.find((s) => s.facilityId === schedule.facility && s.bloodType === schedule.bloodType);
      if (record) record.unitsAvailable += schedule.unitsRequested;
      else stock.push({ id: id(), facilityId: schedule.facility, bloodType: schedule.bloodType, unitsAvailable: schedule.unitsRequested });
      const donor = users.find((u) => u.id === schedule.donor);
      if (donor) {
        const next = new Date(Date.now() + WAIT_DAYS * DAY);
        next.setUTCHours(0, 0, 0, 0);
        donor.lastDonationDate = new Date().toISOString();
        donor.nextEligibleDate = next.toISOString();
      }
      return;
    }
  }
  throw new Refused(404, "Not found");
}

window.fetch = async (input, init) => {
  await new Promise((resolve) => setTimeout(resolve, 120));
  const json = (status: number, value: unknown) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
  try {
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    return json(200, answer(init?.method ?? "GET", new URL(String(input), "http://demo"), body) ?? { success: true });
  } catch (error) {
    if (error instanceof Refused) return json(error.status, { message: error.message });
    throw error;
  }
};
