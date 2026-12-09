import { PolicyPage } from "../policy-page";
export const metadata = { title: "Delete your data · Defilter" };
export default function Page() {
  return (
    <PolicyPage title="Delete your data">
      <div className="info-content">
        <p>
          You can delete individual photos and replies from their menus, or
          delete your entire Defilter account.
        </p>
        <ol>
          <li>
            Sign in to Defilter with your Google account or email and password.
          </li>
          <li>
            Open Settings. Export your data first if you want to keep a copy.
          </li>
          <li>
            Select Delete account, type your handle, and confirm your sign-in.
          </li>
        </ol>
        <p>
          Deletion removes your live profile, photos, replies, connections,
          saved moments, and Defilter login. It does not delete your Google
          account. If sign-in cleanup is interrupted, Defilter will ask you to
          finish deletion when you return.
        </p>
        <p>
          A minimal deleted-account identifier remains to reject old sign-in
          tokens. Hosting/provider logs and backups follow their providers’
          retention policies. Copies saved by other people cannot be recalled.
        </p>
        <p>
          Lost access? Use Forgot password on the sign-in screen or recover your
          Google account. For a technical issue, contact the owner through the{" "}
          <a
            href="https://github.com/Jameslovecs/defilter/issues"
            target="_blank"
            rel="noreferrer"
          >
            project repository
          </a>
          . Issues are public; do not post passwords, private photos, or
          personal account details.
        </p>
      </div>
    </PolicyPage>
  );
}
