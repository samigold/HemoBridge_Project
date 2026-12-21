import { Link } from "react-router-dom";
import { BLOOD_TYPES } from "../api";
import { BagLabel } from "../ui";

export function Home() {
  return (
    <div className="home">
      <div className="home-lead">
        <h1>What's your blood type?</h1>
        <p>
          Hospitals post the blood they need. Pick your type to sign up, see the
          requests you can answer, and choose a day to donate.
        </p>
      </div>

      <ul className="rack">
        {BLOOD_TYPES.map((type) => (
          <li key={type}>
            <Link to={`/join?type=${encodeURIComponent(type)}`} aria-label={`Sign up as ${type}`}>
              <BagLabel type={type} size="large" />
            </Link>
          </li>
        ))}
      </ul>

      <p className="home-unsure">
        Not sure? Any hospital or clinic lab can test you. Come back once you know, because we only show you requests for your exact type.
      </p>

      <section className="home-hospital">
        <h2>For hospitals and blood banks</h2>
        <p>Post what you're short of, confirm donors, and keep your stock count in one place.</p>
        <Link className="button button-light" to="/join/hospital">Register a hospital</Link>
      </section>
    </div>
  );
}
