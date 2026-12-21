import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, fetchData, type Facility, type Page, type Profile, type Schedule } from "../api";
import { useSession } from "../session";
import { BagLabel, ConfirmButton, Field, Form, formatDay, formatWhen, Loaded, Pager, readWhen, statusText, units, useLoad, WhenFields } from "../ui";

/** True when the donor still can't give on this date. */
const waitingUntil = (me: Profile, date: string) => !!me.nextEligibleDate && new Date(date) < new Date(me.nextEligibleDate);

function DonorStanding() {
  const session = useSession();
  const me = session.me!;
  useEffect(() => {
    session.refresh().catch(() => {}); // a hospital may have marked a donation since sign in
  }, [session.refresh]);
  const waiting = me.nextEligibleDate && new Date(me.nextEligibleDate) > new Date();
  return (
    <aside className="standing">
      <BagLabel type={me.bloodType!} size="large" />
      <p className="standing-now">
        {waiting ? `You can donate again from ${formatDay(me.nextEligibleDate!)}`
          : me.isEligible ? "No waiting period right now"
          : "You're marked as not able to donate"}
      </p>
      {me.lastDonationDate && <p className="muted">Last donated {formatDay(me.lastDonationDate)}</p>}
      <p className="muted">The hospital checks your health on the day and has the final say.</p>
    </aside>
  );
}

function Hospital({ of }: { of: Schedule }) {
  return of.facilityId ? (
    <>
      <h2>{of.facilityId.name}</h2>
      <p>{of.facilityId.address}<br />Open {of.facilityId.operationalHours}</p>
    </>
  ) : <h2>Hospital no longer listed</h2>;
}

export function OpenRequests() {
  const me = useSession().me!;
  const [page, setPage] = useState(1);
  const [answering, setAnswering] = useState<string>();
  const [done, setDone] = useState<string>();
  const requests = useLoad(() => fetchData<Page<Schedule>>(`/donation/schedule/donor?status=PENDING&page=${page}`), [page]);

  return (
    <div className="with-aside">
      <DonorStanding />
      <div>
        <h1>Hospitals asking for {me.bloodType}</h1>
        {done && <p className="notice notice-good" role="status">{done} <Link to="/donations">See my donations</Link></p>}
        <Loaded of={requests}>
          {(result) => result.list.length === 0 ? (
            <p>Nobody needs {me.bloodType} at the moment. You can still <Link to="/hospitals">book a visit</Link> at a hospital.</p>
          ) : (
            <>
              <ul className="rows">
                {result.list.map((request) => (
                  <li key={request.id} className="row">
                    <div className="row-main"><Hospital of={request} /></div>
                    <div className="row-facts">
                      {request.urgencyLevel === "high" && <strong className="tag">Urgent</strong>}
                      <strong>{units(request.unitsRequested)}</strong>
                      <span>for {formatWhen(request.preferredDate)}</span>
                    </div>
                    {request.additionalNotes && <p className="row-note">{request.additionalNotes}</p>}
                    <div className="row-action">
                      {answering === request.id ? (
                        <Form
                          submit="Confirm this time" onCancel={() => setAnswering(undefined)}
                          onSubmit={async (values) => {
                            const preferredDate = readWhen(values);
                            await api(`/donation/schedule/${request.id}/assign`, "PATCH", { preferredDate });
                            setAnswering(undefined);
                            setDone(`${request.facilityId?.name ?? "The hospital"} is expecting you on ${formatWhen(preferredDate)}.`);
                            await requests.reload();
                          }}
                        >
                          <WhenFields initial={new Date(request.preferredDate)} dayLabel="When will you come?" />
                        </Form>
                      ) : waitingUntil(me, request.preferredDate) ? (
                        <p className="muted">Your waiting period ends after this date.</p>
                      ) : <button className="button" onClick={() => setAnswering(request.id)}>I'll donate</button>}
                    </div>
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

export function Hospitals() {
  const me = useSession().me!;
  const [page, setPage] = useState(1);
  const [booking, setBooking] = useState<string>();
  const [done, setDone] = useState<string>();
  const facilities = useLoad(() => fetchData<Page<Facility>>(`/facility/${page}`), [page]);

  return (
    <>
      <h1>Book a visit</h1>
      <p className="intro">Choose a hospital and a time. Your booking is confirmed once the hospital approves it.</p>
      {done && <p className="notice notice-good" role="status">{done} <Link to="/donations">See my donations</Link></p>}
      <Loaded of={facilities}>
        {(result) => result.list.length === 0 ? <p>No hospitals have registered yet.</p> : (
          <>
            <ul className="rows">
              {result.list.map((facility) => {
                const mine = facility.bloodStock[me.bloodType!];
                return (
                  <li key={facility.id} className="row">
                    <div className="row-main">
                      <h2>{facility.name}</h2>
                      <p>{facility.address}<br />Open {facility.operationalHours}</p>
                    </div>
                    <div className="row-facts">
                      <strong className={mine?.status === "critical" ? "urgent" : ""}>
                        {mine ? `${units(mine.units)} of ${me.bloodType}` : `${me.bloodType} stock not listed`}
                      </strong>
                      {mine && <span>in stock now</span>}
                    </div>
                    <div className="row-action">
                      {booking === facility.id ? (
                        <Form
                          submit="Ask for this time" onCancel={() => setBooking(undefined)}
                          onSubmit={async (values) => {
                            const preferredDate = readWhen(values);
                            await api("/donation/schedule", "POST", {
                              facilityId: facility.id, bloodType: me.bloodType, preferredDate, additionalNotes: values.additionalNotes || undefined,
                            });
                            setBooking(undefined);
                            setDone(`Sent to ${facility.name} for ${formatWhen(preferredDate)}.`);
                          }}
                        >
                          <WhenFields initial={me.nextEligibleDate ? new Date(me.nextEligibleDate) : undefined} />
                          <Field label="Anything they should know? (optional)" name="additionalNotes" required={false} />
                        </Form>
                      ) : <button className="button button-plain" onClick={() => setBooking(facility.id)}>Book</button>}
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pager page={result} onPage={setPage} />
          </>
        )}
      </Loaded>
    </>
  );
}

export function MyDonations() {
  const [page, setPage] = useState(1);
  const donations = useLoad(() => fetchData<Page<Schedule>>(`/donation/schedule/donor?page=${page}`), [page]);

  return (
    <>
      <h1>My donations</h1>
      <Loaded of={donations}>
        {(result) => result.list.length === 0 ? (
          <p>Nothing here yet. <Link to="/requests">See who needs your blood type</Link>.</p>
        ) : (
          <>
            <ul className="rows">
              {result.list.map((donation) => {
                const open = donation.status === "PENDING" || donation.status === "APPROVED";
                return (
                  <li key={donation.id} className={open ? "row" : "row row-past"}>
                    <div className="row-main"><Hospital of={donation} /></div>
                    <div className="row-facts">
                      <strong>{formatWhen(donation.preferredDate)}</strong>
                      <span>{statusText(donation)}</span>
                    </div>
                    {open && (
                      <div className="row-action">
                        <ConfirmButton
                          plain label="Cancel" yes="Yes, cancel it"
                          question="Cancel this donation? The hospital won't be expecting you."
                          onConfirm={async () => {
                            await api(`/donation/schedule/${donation.id}/decline`, "POST");
                            await donations.reload();
                          }}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <Pager page={result} onPage={setPage} />
          </>
        )}
      </Loaded>
    </>
  );
}
