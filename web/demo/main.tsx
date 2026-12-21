import "../src/fonts";
import "../src/styles.css";
import "./demo.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { App } from "../src/App";
import type { Role } from "../src/api";
import { SessionProvider } from "../src/session";
import { signInAs } from "./server";

const VIEWS: [string, Role | null][] = [["Visitor", null], ["Donor", "donor"], ["Hospital", "facility_staff"], ["Admin", "admin"]];

function Demo() {
  const [visit, setVisit] = useState({ count: 0, label: "Visitor" });
  return (
    <>
      <div className="demo-bar">
        <p>Demo with made-up people and hospitals. Nothing you type is sent or saved, so don't use a real password.</p>
        <div role="group" aria-label="See the site as">
          {VIEWS.map(([label, role]) => (
            <button key={label} aria-pressed={visit.label === label} onClick={() => {
              signInAs(role);
              setVisit({ count: visit.count + 1, label });
            }}>{label}</button>
          ))}
        </div>
      </div>
      <MemoryRouter key={visit.count}>
        <SessionProvider>
          <App />
        </SessionProvider>
      </MemoryRouter>
    </>
  );
}

// Page hosts that run the demo in a sandboxed frame can block form submits, so hand
// the submit to the page ourselves. Pressing Enter also arrives here as a click.
document.addEventListener("click", (event) => {
  const button = (event.target as Element).closest("button");
  if (!button?.form || button.type !== "submit") return;
  event.preventDefault();
  if (button.form.reportValidity()) button.form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
});

createRoot(document.getElementById("root")!).render(<Demo />);
