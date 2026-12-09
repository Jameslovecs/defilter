export function InfoContent({ kind }: { kind: string }) {
  return (
    <div className="info-content">
      {kind === "about" ? (
        <>
          <h3>Photos without filters.</h3>
          <p>
            Defilter is a place to share everyday photos. Take a picture with
            the camera, add a caption, and post it. There are no uploads, beauty
            filters, or editing tools.
          </p>
          <h4>Share first. Then connect.</h4>
          <p>
            Post a photo to start following people and commenting. Your feed
            shows recent posts in order, with no public like counts.
          </p>
          <h4>About camera photos</h4>
          <p>
            Defilter does not add filters or retouch your photos. Devices still
            process camera images, and a browser cannot verify what is in front
            of the lens. You can report misleading content from a post’s menu.
          </p>
          <a
            href="https://github.com/Jameslovecs/defilter"
            target="_blank"
            rel="noreferrer"
            className="text-button"
          >
            Explore the open-source project
          </a>
        </>
      ) : kind === "rules" ? (
        <>
          <p className="lead">
            Be real. Be kind. Leave room for other people to be themselves.
          </p>
          <h4>Capture here, share honestly.</h4>
          <p>
            Use Defilter’s live camera. No uploaded photos, beauty filters, face
            reshaping, or deceptive screen rephotography. Your face doesn’t have
            to be in the picture. Captions should represent the moment honestly.
          </p>
          <h4>We promise tools, not proof.</h4>
          <p>
            “Camera moment” means a photo was submitted through our camera flow.
            It is not a forensic guarantee. Browsers and devices process images,
            and a web app cannot rule out virtual cameras, altered device feeds,
            or photos of screens. Report misleading content so it can be
            reviewed.
          </p>
          <h4>Connection comes first.</h4>
          <p>
            Share at least one moment before following people or replying. Be
            curious and respectful. No harassment, hate, sexual content, graphic
            violence, scams, spam, or impersonation. Don’t comment on someone’s
            body or appearance without invitation.
          </p>
          <h4>Respect everyone’s boundaries.</h4>
          <p>
            This community is for adults 18 and over. Ask permission before
            sharing identifiable people. Never post private documents, someone’s
            address, or identifying information without consent.
          </p>
          <h4>You’re in control.</h4>
          <p>
            Delete your moments and replies, remove replies on your own posts,
            block members, and report concerns from the moment menu. Reports go
            to the site owner for manual review; there is no guaranteed response
            time. Content can be removed and accounts suspended for breaking
            these rules.
          </p>
          <h4>Keep your own limits.</h4>
          <p>
            No daily streak to protect. No ranking to climb. Take a break
            whenever you want. Your feed will be here.
          </p>
        </>
      ) : (
        <>
          <p className="lead">
            Clear boundaries make room for real connection.
          </p>
          <small>Effective December 9, 2026</small>
          <h4>What is public</h4>
          <p>
            Your display name, handle, bio, avatar color, posted photos, and
            replies are visible to anyone, including signed-out visitors. Don’t
            share sensitive information. Saved moments, notifications, and your
            block list are private to your account. Reports are visible to the
            site owner.
          </p>
          <h4>What we collect and why</h4>
          <p>
            Firebase Authentication manages your login using email/password, or
            Google. Your provider supplies a user ID and, when available, an
            email address. Your email is private and is used for account access,
            verification, recovery, and moderator recognition. Passwords are
            handled by Firebase, never stored in Defilter’s database. We store
            your profile, photos, captions, comments, follows, saved posts,
            notifications, reports, and temporary capture/rate-limit records.
          </p>
          <h4>Your camera</h4>
          <p>
            Camera access is requested only when you open it. Audio is never
            requested. A still image uploads only when you press “Share moment.”
            Defilter encodes the camera frame as a JPEG without beauty tools or
            image filters. No location permission is requested and source camera
            metadata is not copied.
          </p>
          <h4>Hosting and sign-in</h4>
          <p>
            The service uses ChatGPT Sites hosting, Cloudflare-backed database
            and photo storage, and Google Firebase Authentication. Google
            processes sign-in requests under its own policies. Essential browser
            storage keeps you signed in. Defilter does not install advertising
            trackers or sell your data. Example images are bundled with the app.
          </p>
          <h4>Retention and deletion</h4>
          <p>
            Content stays until you delete it or your account. Account deletion
            removes your live profile, photos, replies, connections, and
            Defilter authentication account. A minimal deleted-account
            identifier is kept to reject old sign-in tokens. Provider logs and
            backups may persist under provider retention policies. Copies others
            have made cannot be recalled. Export your data from Settings before
            deleting.
          </p>
          <h4>Blocking and visibility</h4>
          <p>
            Blocking limits signed-in discovery and interaction in both
            directions. It does not make your public profile or photos private
            to signed-out visitors. There are no private messages or
            private-post controls in this release.
          </p>
          <h4>Questions or concerns</h4>
          <p>
            Use the report action for community concerns. For technical or
            privacy support, open an issue in the{" "}
            <a
              href="https://github.com/Jameslovecs/defilter/issues"
              target="_blank"
              rel="noreferrer"
            >
              project repository
            </a>
            . GitHub issues are public: do not include private information or
            sensitive photos.
          </p>
        </>
      )}
    </div>
  );
}
