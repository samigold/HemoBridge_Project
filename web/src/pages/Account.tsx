import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api, ApiError, BLOOD_TYPES, type BloodType } from "../api";
import { homeFor } from "../App";
import { useSession, wait } from "../session";
import { BagLabel, Field, Form } from "../ui";

export const PasswordField = () => (
  <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} hint="At least 8 characters" />
);

export function SignIn() {
  const { me, expired, signIn } = useSession();
  const { state } = useLocation();

  if (me) return <Navigate to={state?.from ?? homeFor(me.role)} replace />;

  return (
    <div className="narrow">
      <h1>Sign in</h1>
      {expired && <p className="notice">You were signed out because your session ended. Sign in to carry on.</p>}
      {state?.message && <p className="notice">{state.message}</p>}
      <Form
        submit="Sign in"
        onSubmit={async ({ email, password }) => {
          try {
            await signIn(email.trim(), password);
          } catch (error) {
            if (error instanceof ApiError && error.status === 404) throw new Error("That email and password don't match an account.");
            throw error;
          }
        }}
      >
        <Field label="Email" name="email" type="email" autoComplete="username" />
        <Field label="Password" name="password" type="password" autoComplete="current-password" />
      </Form>
      <p className="after-form">New here? <Link to="/join">Sign up to donate</Link> or <Link to="/join/hospital">register a hospital</Link>.</p>
    </div>
  );
}

export function JoinDonor() {
  const { me, refresh } = useSession();
  const [params] = useSearchParams();
  const asked = params.get("type") as BloodType;
  const [type, setType] = useState<BloodType | undefined>(BLOOD_TYPES.includes(asked) ? asked : undefined);

  if (me) return <Navigate to={homeFor(me.role)} replace />;

  return (
    <div className="join">
      <div className="join-side">
        <h1>Sign up to donate</h1>
        <fieldset className="type-picker">
          <legend>Your blood type</legend>
          {BLOOD_TYPES.map((option) => (
            <label key={option}>
              <input type="radio" name="bloodType" form="join" value={option} checked={type === option} onChange={() => setType(option)} />
              <BagLabel type={option} />
            </label>
          ))}
        </fieldset>
      </div>
      <Form
        submit="Create account"
        onSubmit={async (values) => {
          if (!type) throw new Error("Choose your blood type first.");
          await api("/users/register/donor", "POST", { ...values, email: values.email.trim(), bloodType: type });
          await refresh();
        }}
      >
        <div className="field-row">
          <Field label="First name" name="firstName" autoComplete="given-name" />
          <Field label="Last name" name="lastName" autoComplete="family-name" />
        </div>
        <Field label="Phone number" name="phoneNumber" type="tel" autoComplete="tel" />
        <Field label="Address" name="address" autoComplete="street-address" />
        <Field label="Email" name="email" type="email" autoComplete="username" />
        <PasswordField />
      </Form>
    </div>
  );
}

export function JoinHospital() {
  const { me, signIn } = useSession();
  const navigate = useNavigate();

  if (me) return <Navigate to={homeFor(me.role)} replace />;

  return (
    <div className="narrow">
      <h1>Register a hospital</h1>
      <p>This also creates the first staff account. You can add colleagues once you're in.</p>
      <Form
        submit="Register hospital"
        onSubmit={async (values) => {
          const email = values.personnelEmail.trim();
          await api("/facility", "POST", { ...values, personnelEmail: email });

          // The staff account is created just after the hospital, so give it a moment
          for (let attempt = 0; attempt < 6; attempt++) {
            await wait(400);
            try {
              await signIn(email, values.personnelPassword);
              return;
            } catch {
              /* not there yet */
            }
          }
          navigate("/sign-in", { state: { message: "Your hospital is registered. Sign in with the staff account you just made." } });
        }}
      >
        <h2>The hospital</h2>
        <Field label="Name" name="facilityName" />
        <Field label="Address" name="address" />
        <Field label="Opening hours for donors" name="operationalHours" placeholder="8 AM - 5 PM" />
        <h2>Your staff account</h2>
        <div className="field-row">
          <Field label="First name" name="personnelFirstname" autoComplete="given-name" />
          <Field label="Last name" name="personnelLastname" autoComplete="family-name" />
        </div>
        <Field label="Phone number" name="personnelPhoneNumber" type="tel" autoComplete="tel" />
        <Field label="Work email" name="personnelEmail" type="email" autoComplete="username" />
        <Field label="Password" name="personnelPassword" type="password" autoComplete="new-password" minLength={8} hint="At least 8 characters" />
      </Form>
    </div>
  );
}
