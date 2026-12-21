import { useState } from "react";
import { api, BLOOD_TYPES, fetchData, type BloodType, type Page, type Schedule, type StaffMember, type Stock } from "../api";
import { useSession } from "../session";
import { BagLabel, ConfirmButton, Field, Form, formatWhen, Loaded, Pager, readWhen, statusText, units, useLoad, WhenFields } from "../ui";
import { PasswordField } from "./Account";

const BloodTypeOptions = () => <>{BLOOD_TYPES.map((type) => <option key={type}>{type}</option>)}</>;

function ScheduleRow({ schedule, reload }: { schedule: Schedule; reload: () => Promise<void> }) {
  const { id, status, bloodType, unitsRequested, createdBy, donorId } = schedule;
  const act = (action: string) => async () => {
    await api(`/donation/schedule/${id}/${action}`, "POST");
    await reload();
  };
  const booking = createdBy === "donor";
  const open = status === "PENDING" || status === "APPROVED";

  return (
    <li className={`row row-typed ${open ? "" : "row-past"} `}>
      <BagLabel type={bloodType} size="small" />
      <div className="row-main">
        <h2 className={donorId ? "name" : ""}>{donorId ? `${donorId.firstName} ${donorId.lastName}` : booking ? "Donor account not found" : units(unitsRequested)}</h2>
        <p>{formatWhen(schedule.preferredDate)}{donorId && `, ${units(unitsRequested)}`}</p>
      </div>
      <div className="row-facts">
        {open && schedule.urgencyLevel === "high" && <strong className="tag">Urgent</strong>}
        <span>{booking && status === "PENDING" ? "Waiting for you" : statusText(schedule)}</span>
      </div>
      {schedule.additionalNotes && <p className="row-note">{schedule.additionalNotes}</p>}
      {open && (
        <div className="row-action">
          {status === "APPROVED" && (
            <ConfirmButton
              label="Mark as donated" yes="Yes, they donated"
              question={`This adds ${units(unitsRequested)} of ${bloodType} to your stock and starts the donor's waiting period. It can't be undone.`}
              onConfirm={act("complete")}
            />
          )}
          {booking && status === "PENDING" && (
            <ConfirmButton label="Approve" yes="Yes, approve" question="Confirm this time? The donor will see it as confirmed." onConfirm={act("approve")} />
          )}
          <ConfirmButton
            plain label={booking && status === "PENDING" ? "Decline" : "Cancel"} yes={booking && status === "PENDING" ? "Yes, decline" : "Yes, cancel it"}
            question={donorId ? "The donor will see that this isn't going ahead." : "Donors will no longer see this request."}
            onConfirm={act("decline")}
          />
        </div>
      )}
    </li>
  );
}

function ScheduleList({ schedules, onPage, empty }: { schedules: ReturnType<typeof useLoad<Page<Schedule>>>; onPage: (page: number) => void; empty: string }) {
  return (
    <Loaded of={schedules}>
      {(result) => result.list.length === 0 ? <p>{empty}</p> : (
        <>
          <ul className="rows">{result.list.map((s) => <ScheduleRow key={s.id} schedule={s} reload={schedules.reload} />)}</ul>
          <Pager page={result} onPage={onPage} />
        </>
      )}
    </Loaded>
  );
}

export function HospitalRequests() {
  const [page, setPage] = useState(1);
  const [formKey, setFormKey] = useState(0); // a new key clears the form after posting
  const requests = useLoad(() => fetchData<Page<Schedule>>(`/donation/schedule?creator=facility_staff&page=${page}`), [page]);

  return (
    <div className="with-aside">
      <aside className="panel">
        <h2>Ask for blood</h2>
        <Form
          key={formKey} submit="Post request"
          onSubmit={async (values) => {
            await api("/donation/schedule", "POST", {
              bloodType: values.bloodType,
              unitsRequested: Number(values.unitsRequested),
              urgencyLevel: values.urgencyLevel,
              additionalNotes: values.additionalNotes || undefined,
              preferredDate: readWhen(values),
            });
            setFormKey((key) => key + 1);
            if (page === 1) await requests.reload();
            else setPage(1);
          }}
        >
          <div className="field-row">
            <Field label="Blood type" name="bloodType"><BloodTypeOptions /></Field>
            <Field label="Units" name="unitsRequested" type="number" min={1} step={1} defaultValue={1} />
          </div>
          <WhenFields dayLabel="Needed on" />
          <Field label="How urgent?" name="urgencyLevel" defaultValue="medium">
            <option value="high">Urgent</option>
            <option value="medium">Soon</option>
            <option value="low">Topping up stock</option>
          </Field>
          <Field label="Note for donors (optional)" name="additionalNotes" required={false} hint="Donors can read this, so leave out patient details" />
        </Form>
      </aside>
      <div>
        <h1>Your requests</h1>
        <ScheduleList schedules={requests} onPage={setPage} empty="You haven't asked for any blood yet. Donors with the right type will see what you post." />
      </div>
    </div>
  );
}

export function Bookings() {
  const [page, setPage] = useState(1);
  const bookings = useLoad(() => fetchData<Page<Schedule>>(`/donation/schedule?creator=donor&page=${page}`), [page]);
  return (
    <>
      <h1>Bookings from donors</h1>
      <ScheduleList schedules={bookings} onPage={setPage} empty="No donors have booked a visit yet." />
    </>
  );
}

function StockCell({ type, record, onSaved }: { type: BloodType; record?: Stock; onSaved: () => Promise<void> }) {
  const facilityId = useSession().me!.facilityId!;
  const [editing, setEditing] = useState(false);

  return (
    <li className="stock-cell">
      <BagLabel type={type} />
      {editing ? (
        <Form
          submit="Save" onCancel={() => setEditing(false)}
          onSubmit={async (values) => {
            const unitsAvailable = Number(values.units);
            const path = `/facility/${facilityId}/inventory`;
            if (record) await api(`${path}/${record.id}`, "PUT", { facilityId, bloodType: type, unitsAvailable });
            else await api(path, "POST", { bloodType: type, unitsAvailable });
            await onSaved();
            setEditing(false);
          }}
        >
          <Field label={`Units of ${type}`} name="units" type="number" min={0} step={1} defaultValue={record?.unitsAvailable ?? 0} autoFocus />
        </Form>
      ) : (
        <div>
          {record ? (
            <p className={record.unitsAvailable <= 1 ? "count urgent" : "count"}>
              {record.unitsAvailable}<span>{record.unitsAvailable <= 1 ? "critical" : record.unitsAvailable <= 6 ? "low" : "units"}</span>
            </p>
          ) : <p className="count count-none">–<span>not counted</span></p>}
          <button className="link" onClick={() => setEditing(true)} aria-label={`Change ${type} count`}>{record ? "Change" : "Add count"}</button>
        </div>
      )}
    </li>
  );
}

export function StockPage() {
  const me = useSession().me!;
  const stock = useLoad(() => fetchData<Stock[]>(`/facility/${me.facilityId}/inventory`), [me.facilityId]);
  return (
    <>
      <h1>Blood in stock</h1>
      <p className="intro">Donations you mark as donated are added for you. Change a count when you use blood or do a stock check.</p>
      <Loaded of={stock}>
        {(records) => (
          <ul className="stock">
            {BLOOD_TYPES.map((type) => <StockCell key={type} type={type} record={records.find((r) => r.bloodType === type)} onSaved={stock.reload} />)}
          </ul>
        )}
      </Loaded>
    </>
  );
}

export function TeamList({ facilityId, title }: { facilityId: string; title: string }) {
  const [page, setPage] = useState(1);
  const [formKey, setFormKey] = useState(0);
  const [added, setAdded] = useState<string>();
  const team = useLoad(() => fetchData<Page<StaffMember>>(`/facility/${facilityId}/staff?page=${page}`), [facilityId, page]);

  return (
    <div className="with-aside">
      <aside className="panel">
        <h2>Add someone</h2>
        <p>Give them the email and password yourself. HemoBridge doesn't email them.</p>
        <Form
          key={formKey} submit="Add to team"
          onSubmit={async (values) => {
            await api("/users/register/facility-staff", "POST", { ...values, email: values.email.trim(), facilityId });
            setAdded(`${values.firstName} ${values.lastName} can now sign in.`);
            setFormKey((key) => key + 1);
            setTimeout(team.reload, 500); // their entry is created just after the account
          }}
        >
          <div className="field-row">
            <Field label="First name" name="firstName" />
            <Field label="Last name" name="lastName" />
          </div>
          <Field label="Phone number" name="phoneNumber" type="tel" />
          <Field label="Address" name="address" />
          <Field label="Email" name="email" type="email" autoComplete="off" />
          <PasswordField />
        </Form>
      </aside>
      <div>
        <h1>{title}</h1>
        {added && <p className="notice notice-good" role="status">{added}</p>}
        <Loaded of={team}>
          {(result) => (
            <>
              <ul className="rows">
                {result.list.map((person) => (
                  <li key={person.id} className="row">
                    <div className="row-main"><h2 className="name">{person.firstName} {person.lastName}</h2></div>
                    <div className="row-facts"><a href={`tel:${person.phoneNumber}`}>{person.phoneNumber}</a></div>
                  </li>
                ))}
              </ul>
              <Pager page={result} onPage={setPage} />
            </>
          )}
        </Loaded>
      </div>
    </div>
  );
}

export function Team() {
  const me = useSession().me!;
  return <TeamList facilityId={me.facilityId!} title="Your team" />;
}
