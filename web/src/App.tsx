import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import type { Role } from "./api";
import { useSession } from "./session";
import { Home } from "./pages/Home";
import { JoinDonor, JoinHospital, SignIn } from "./pages/Account";
import { Hospitals, MyDonations, OpenRequests } from "./pages/Donor";
import { Bookings, HospitalRequests, StockPage, Team } from "./pages/Hospital";
import { AdminHospitals, Admins } from "./pages/Admin";

const NAV: Record<Role, [string, string][]> = {
  donor: [["/requests", "Requests"], ["/hospitals", "Book a visit"], ["/donations", "My donations"]],
  facility_staff: [["/needs", "Requests"], ["/bookings", "Bookings"], ["/stock", "Stock"], ["/team", "Team"]],
  admin: [["/admin", "Hospitals"], ["/admins", "Admins"]],
  care_giver: [],
};
export const homeFor = (role: Role) => NAV[role][0]?.[0] ?? "/caregiver";

function Only({ role, children }: { role: Role; children: ReactNode }) {
  const { me } = useSession();
  const { pathname } = useLocation();
  if (!me) return <Navigate to="/sign-in" replace state={{ from: pathname }} />;
  if (me.role !== role) return <Navigate to={homeFor(me.role)} replace />;
  return <>{children}</>;
}

function SignOut() {
  const { signOut } = useSession();
  const [failed, setFailed] = useState(false);
  return (
    <button className="top-link" onClick={() => signOut().catch(() => setFailed(true))}>
      {failed ? "Sign out failed, try again" : "Sign out"}
    </button>
  );
}

export function App() {
  const { me, loadError } = useSession();
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  if (me === undefined) return <p className="starting">Loading…</p>;

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <div className="top-inner">
          <Link to={me ? homeFor(me.role) : "/"} className="brand">HemoBridge</Link>
          {me && (
            <nav aria-label="Main">
              {NAV[me.role].map(([to, label]) => <NavLink key={to} to={to} className="top-link">{label}</NavLink>)}
            </nav>
          )}
          <div className="top-end">
            {me ? (
              <>
                <span className="who">{me.facilityName ?? <span className="name">{me.firstName} {me.lastName}</span>}</span>
                <SignOut />
              </>
            ) : (
              <NavLink to="/sign-in" className="top-link">Sign in</NavLink>
            )}
          </div>
        </div>
      </header>
      <main id="main">
        {loadError && <p className="notice notice-bad" role="alert">{loadError}</p>}
        <Routes>
          <Route path="/" element={me ? <Navigate to={homeFor(me.role)} replace /> : <Home />} />
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="/join" element={<JoinDonor />} />
          <Route path="/join/hospital" element={<JoinHospital />} />
          <Route path="/requests" element={<Only role="donor"><OpenRequests /></Only>} />
          <Route path="/hospitals" element={<Only role="donor"><Hospitals /></Only>} />
          <Route path="/donations" element={<Only role="donor"><MyDonations /></Only>} />
          <Route path="/needs" element={<Only role="facility_staff"><HospitalRequests /></Only>} />
          <Route path="/bookings" element={<Only role="facility_staff"><Bookings /></Only>} />
          <Route path="/stock" element={<Only role="facility_staff"><StockPage /></Only>} />
          <Route path="/team" element={<Only role="facility_staff"><Team /></Only>} />
          <Route path="/admin" element={<Only role="admin"><AdminHospitals /></Only>} />
          <Route path="/admins" element={<Only role="admin"><Admins /></Only>} />
          <Route path="/caregiver" element={<Only role="care_giver"><h1>Caregiver accounts</h1><p>There's nothing for caregivers to do on HemoBridge yet.</p></Only>} />
          <Route path="*" element={<><h1>Page not found</h1><p><Link to="/">Go to the start page</Link></p></>} />
        </Routes>
      </main>
    </>
  );
}
