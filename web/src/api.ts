export const BLOOD_TYPES = ["O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-"] as const;
export type BloodType = (typeof BLOOD_TYPES)[number];
export type Role = "donor" | "facility_staff" | "admin" | "care_giver";
export type Status = "PENDING" | "APPROVED" | "REJECTED" | "COMPLETED" | "CANCELLED";

export interface Profile {
  id: string;
  firstName: string;
  lastName: string;
  role: Role;
  // donors
  bloodType?: BloodType;
  isEligible?: boolean;
  lastDonationDate?: string | null;
  nextEligibleDate?: string | null;
  // facility staff
  facilityId?: string;
  facilityName?: string;
}

export interface Schedule {
  id: string;
  donorId?: { firstName: string; lastName: string };
  facilityId?: { name: string; address: string; operationalHours: string };
  createdBy: "donor" | "facility_staff";
  bloodType: BloodType;
  unitsRequested: number;
  additionalNotes?: string;
  preferredDate: string;
  urgencyLevel: "high" | "medium" | "low";
  status: Status;
}

export interface Facility {
  id: string;
  name: string;
  address: string;
  operationalHours: string;
  bloodStock: Partial<Record<BloodType, { units: number; status: "critical" | "low" | "normal" }>>;
}

export interface Stock {
  id: string;
  bloodType: BloodType;
  unitsAvailable: number;
}

export interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
}

export interface Page<T> {
  list: T[];
  currentPage: number;
  totalPages: number;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Couldn't reach HemoBridge. Check your connection and try again.");
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event("session-ended"));
    const message = res.status < 500 && json?.message;
    throw new ApiError(res.status, message || "Something went wrong on our side. Try again in a moment.");
  }
  return json as T;
}

/** For endpoints that wrap their result in `data`. */
export async function fetchData<T>(path: string): Promise<T> {
  return (await api<{ data: T }>(path)).data;
}

export const errorText = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");
