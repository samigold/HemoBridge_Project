import { useState } from "react";
import { api, fetchData, type Facility, type Page } from "../api";
import { Field, Form, Loaded, Pager, useLoad } from "../ui";
import { PasswordField } from "./Account";
import { TeamList } from "./Hospital";

export function AdminHospitals() {
  const [page, setPage] = useState(1);
  const [chosen, setChosen] = useState<Facility>();
  const facilities = useLoad(() => fetchData<Page<Facility>>(`/facility/${page}`), [page]);

  if (chosen)
    return (
      <>
        <p><button className="link" onClick={() => setChosen(undefined)}>All hospitals</button></p>
        <TeamList facilityId={chosen.id} title={chosen.name} />
      </>
    );

  return (
    <>
      <h1>Hospitals</h1>
      <Loaded of={facilities}>
        {(result) => result.list.length === 0 ? <p>No hospitals have registered yet.</p> : (
          <>
            <ul className="rows">
              {result.list.map((facility) => (
                <li key={facility.id} className="row">
                  <div className="row-main"><h2>{facility.name}</h2><p>{facility.address}</p></div>
                  <div className="row-action"><button className="button button-plain" onClick={() => setChosen(facility)}>See staff</button></div>
                </li>
              ))}
            </ul>
            <Pager page={result} onPage={setPage} />
          </>
        )}
      </Loaded>
    </>
  );
}

export function Admins() {
  const [formKey, setFormKey] = useState(0);
  const [added, setAdded] = useState<string>();
  return (
    <div className="narrow">
      <h1>Add an admin</h1>
      <p>Admins can add staff to any hospital and add other admins.</p>
      {added && <p className="notice notice-good" role="status">{added}</p>}
      <Form
        key={formKey} submit="Add admin"
        onSubmit={async (values) => {
          await api("/users/register/admin", "POST", { ...values, email: values.email.trim() });
          setAdded(`${values.firstName} ${values.lastName} can now sign in as an admin.`);
          setFormKey((key) => key + 1);
        }}
      >
        <div className="field-row">
          <Field label="First name" name="firstName" />
          <Field label="Last name" name="lastName" />
        </div>
        <Field label="Email" name="email" type="email" autoComplete="off" />
        <PasswordField />
      </Form>
    </div>
  );
}
