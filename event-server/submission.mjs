import { shell } from "./shell.mjs";
import { escape as e } from "./model.mjs";
const endpoint = "https://us-central1-enthusiasts-76ad0.cloudfunctions.net/submitOrganizerEvent";
const input = (name, label, type = "text", max = 300, required = true) =>
  `<label class="submission-field">${label}<input name="${name}" type="${type}" maxlength="${max}"${required ? " required" : ""}></label>`;
const stepHeading = (number, title) => `
<div class="step-heading">
  <p>Step ${number} of 4</p>
  <div class="step-track" aria-hidden="true">${[1,2,3,4].map(n => n <= number ? '<i class="active"></i>' : '<i></i>').join("")}</div>
  <h1 tabindex="-1">${title}</h1>
</div>`;

export function submissionPage(siteKey = "") {
  const content = `<link rel="stylesheet" href="/event-studio.css?v=6">
${siteKey ? `<form id="organizer-submission" class="submission-form studio">
<div class="draft-layout" id="draft">
<fieldset id="identity">
${stepHeading(1,"Name your event")}
<p>See your flyer take shape as you type.</p>
${input("name", "Event name")}${input("organizerName", "Organizer or club")}
<button type="button" class="button button-white" id="to-place">Next: Time &amp; place <span aria-hidden="true">→</span></button>
</fieldset>
<fieldset id="basics" hidden>
${stepHeading(2,"Time &amp; place")}
<p>Use the local time at the venue.</p>
<div class="submission-grid">
${input("startLocal", "Start date &amp; time", "datetime-local")}${input("venueName", "Venue name or address")}
${input("city", "City")}${input("state","State or region","text",60)}
${input("countryCode","Country code (US, CA, GB)","text",2)}
<label class="submission-field">Venue time zone<select name="timeZone" required><option value="">Select time zone</option>${["America/Los_Angeles", "America/Denver", "America/Phoenix", "America/Chicago", "America/New_York", "America/Anchorage", "Pacific/Honolulu", "America/Toronto", "America/Vancouver", "Europe/London"].map((zone) => `<option value="${zone}">${zone.replaceAll("_", " ")}</option>`).join("")}<option value="other">Other — enter below</option></select></label><label class="submission-field" id="other-zone-field" hidden>Other time zone<input name="otherTimeZone" maxlength="100" placeholder="Europe/London"></label>
</div>
<details><summary>Address, end time, fees and notes</summary><p>Leave optional fields blank if you’re still planning.</p>
${input("address", "Street address (optional)", "text", 300, false)}
${input("endLocal", "Ends at the venue (optional)", "datetime-local", 300, false)}
<label class="submission-field">What should visitors know? (optional)<textarea name="description" rows="4" maxlength="2000"></textarea></label><label class="submission-field">Admission and entry fees (optional)<textarea name="admissionDetails" rows="2" maxlength="2000"></textarea></label></details>
<div class="actions"><button type="button" id="edit-name">Back</button><button type="button" class="button button-white" id="to-flyer">Next: Flyer →</button></div>
</fieldset>
<figure id="draft-preview">
<figcaption>Flyer preview</figcaption>
<canvas id="sample" width="1080" height="1350" role="img" aria-label="Sample flyer"></canvas>
<img id="draft-flyer" alt="Your finished flyer" hidden>
<p id="sample-note" role="status">Sample preview</p>
<div class="draft-photo" role="group" aria-label="Preview artwork">
<button type="button" id="choose-draft-photo">
<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M3 17l5-5 4 4 3-3 5 5M19 2v6m-3-3h6"/><circle cx="9" cy="8" r="1"/></svg>
<span>Use photo</span></button>
<button type="button" id="choose-draft-flyer">
<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 7h8M8 11h5M8 18l4-4 4 4"/></svg>
<span>Use flyer</span></button>
</div>
<p id="draft-error" role="alert"></p>
</figure>
</div>
<fieldset id="flyer-step" hidden>
${stepHeading(3,"Flyer (optional)")}
<p>Make one for free, upload your own or skip this step.</p>
<div class="choices" role="group" aria-label="Flyer options">
<button type="button" data-mode="upload">Upload</button>
<button type="button" data-mode="create" aria-pressed="true">Create free</button>
<button type="button" data-mode="skip">Skip</button>
</div>
<div id="upload" hidden>
<p>Use a finished flyer without added text. We’ll fit the whole design into a 4:5 frame.</p>
<img alt="Selected flyer" hidden id="uploaded">
<button id="pick-flyer" type="button">Choose flyer</button>
<p>JPG, PNG or WebP up to 12 MiB.</p>
</div>
<div id="create">
<div class="design-options">
<label class="submission-field">Template<select id="template">
<option value="night">Night Meet</option><option value="coffee">Cars &amp; Coffee</option><option value="classic">Classic</option>
</select></label>
<label class="submission-field">Instagram size<select id="format">
<option value="feed">Feed · 4:5</option><option value="story">Story · 9:16</option></select></label>
</div>
<canvas width="1080" height="1350" role="img" aria-label="Event flyer preview"></canvas>
<div><div class="choices">
<button id="photo" type="button">Choose photo</button>
<button id="logo" type="button">Choose logo</button>
</div>
<button type="button" id="reset-photo" hidden>Restore background</button>
<button type="button" id="reset-logo" hidden>Remove logo</button>
<p id="background">Matching artwork…</p>
<details id="customize"><summary>Customize design</summary>
<label class="submission-field">Background<select id="scene"><option value="">Match event city</option><option value="garage">Garage</option><option value="seattle">Seattle</option><option value="portland">Portland</option><option value="los-angeles">Los Angeles</option><option value="miami">Miami</option></select></label>
<label class="submission-field">Headline<select id="lettering"><option value="auto">Template default</option><option value="script">Brush script</option><option value="sport">Racing</option></select></label>
<label class="submission-field">Club colors<select id="palette"><option value="auto">Template default</option><option value="neon">Pink &amp; blue</option><option value="ice">Ice blue</option><option value="gold">Sunset gold</option><option value="red">Race red</option></select></label>
<label class="submission-check" id="fit-option" hidden><input type="checkbox" id="fit">Fit whole photo</label>
<label class="submission-field">Photo zoom<input id="zoom" type="range" min="100" max="200" value="100"></label>
<label class="submission-field">Horizontal position<input id="pan" type="range" min="0" max="100" value="50"></label>
<label class="submission-field">Vertical position<input id="tilt" type="range" min="0" max="100" value="70"></label>
<p>Zoom in for more room to move the photo.</p>
<button type="button" id="reset-frame">Reset framing</button>
<button type="button" id="partner">Add partner logo</button>
<button type="button" id="reset-partner" hidden>Remove partner logo</button>
</details>
<p>Use images you have permission to share. Photos and logos stay on this device. Only the finished flyer goes to review.</p>
<button type="button" id="download">Download PNG</button>
<p><span id="pixels">1080 × 1350</span> · No email needed to download. Event review uses the Feed layout.</p></div></div>
<p id="skip" hidden>Continue without a flyer.</p>
<p role="alert" id="art-error"></p>
<div class="actions"><button type="button" id="edit-event">Back</button><button type="button" class="button button-white" id="to-review">Next: Review →</button></div>
</fieldset>
<fieldset id="review" hidden>
${stepHeading(4,"Review your event")}
<p>Check the listing below. We review each event before it goes live.</p>
<div class="review-layout"><div id="summary"><img alt="Flyer preview" hidden><div></div></div>
<div class="review-fields"><div id="flyer-details" hidden><label class="submission-field">Flyer description<textarea name="flyerDescription" maxlength="1000" rows="2" disabled></textarea></label><label class="submission-check"><input name="flyerPermission" type="checkbox" disabled><span>I have permission for this flyer to appear in RevvRadar and on its website.</span></label></div>
${input("sourceUrl", "Public event or organizer link (https://)", "url", 2048)}
<details><summary>Submission guidelines</summary><p>Car shows, venue-approved meets and closed-course motorsport are welcome. No street takeovers, illegal racing or dangerous driving on public roads.</p><p>Include an organizer link and venue permission. Listings are reviewed and do not imply RevvRadar sponsorship.</p></details>
<label class="submission-field">Venue permission<textarea name="permissionDetails" rows="3" maxlength="2000" required placeholder="Who approved use of the venue?"></textarea></label>${input("contactEmail", "Your email (private)", "email", 254)}<label class="submission-check"><input type="checkbox" name="venueAuthorized" required><span>I’m authorized to submit this event and have venue permission.</span></label><label class="submission-check"><input type="checkbox" name="conductAccepted" required><span>This event follows the submission guidelines.</span></label><p class="submission-privacy">Private submissions are kept for 90 days; approved listings remain. <a href="/privacy.html">Privacy policy</a></p>
<button type="button" id="edit-flyer">Back to flyer</button></div></div>
</fieldset>
<div id="send-panel" hidden><div class="cf-turnstile" data-size="flexible" data-sitekey="${e(siteKey)}" data-action="event_submission" data-callback="submissionChallengeReady" data-expired-callback="submissionChallengeExpired" data-error-callback="submissionChallengeExpired"></div><button class="button button-white" id="submission-send" type="submit" disabled>Submit for review</button><p id="submission-status" role="status" aria-live="polite"></p></div><noscript>Enable JavaScript to make a flyer or submit this form.</noscript></form><section id="submission-received" class="submission-received" hidden aria-labelledby="received-heading"><p class="event-eyebrow">Sent for review</p><h2 id="received-heading" tabindex="-1">We received your event.</h2><p>We’ll review your event before publishing.</p><p id="received-event-name"></p><a class="button button-outline" href="/events/">Browse events</a></section><script src="/event-art.js" defer></script><script src="/event-studio.js?v=6" defer></script><script src="/event-submission.js?v=studio1" defer></script><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" defer></script>`
    : '<section class="submission-policy"><h2>Submissions are temporarily unavailable.</h2><p>Please check back later. Your event has not been submitted.</p></section>'
}
<p class="submission-policy submission-help">Need to change an event? <a href="/contact.html">Contact us</a>.</p>`;
  return shell({
    title: "Submit an Event",
    description: "Submit an authorized car event for review by RevvRadar.",
    path: "/events/submit/",
    canonicalOrigin: "https://revvradar.com",
    content,
  });
}
export async function handleSubmission(request, env = {}, fetcher = fetch) {
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  // Canonicalize navigation only; already-open legacy forms retain same-origin POST support.
  if (["GET", "HEAD"].includes(request.method) &&
      ["reignvillage.com", "www.reignvillage.com", "www.revvradar.com"].includes(new URL(request.url).hostname))
    return new Response(null, { status: 308, headers: {
      ...headers, Location: "https://revvradar.com/events/submit/" + new URL(request.url).search,
    } });
  if (["GET", "HEAD"].includes(request.method))
    return new Response(
      request.method === "HEAD"
        ? null
        : submissionPage(env.EVENT_SUBMISSIONS_ENABLED === "true" ? env.EVENT_SUBMISSION_SITE_KEY : ""),
      { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } },
    );
  const json = (body, status) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  if (request.method !== "POST")
    return new Response(null, { status: 405, headers: { ...headers, Allow: "GET, HEAD, POST" } });
  if (env.EVENT_SUBMISSIONS_ENABLED !== "true" || !env.EVENT_SUBMISSION_SITE_KEY)
    return json({ error: "Submissions are temporarily unavailable." }, 503);
  if (
    request.headers.get("Origin") !== new URL(request.url).origin ||
    !request.headers.get("Content-Type")?.startsWith("application/json")
  )
    return json({ error: "Invalid submission origin or format." }, 400);
  const reader = request.body?.getReader();
  let length = 0;
  const chunks = [];
  if (!reader) return json({ error: "Submission is empty." }, 400);
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 5_610_000) {
        await reader.cancel();
        return json({ error: "Submission is too large." }, 413);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const body = new TextDecoder().decode(bytes);
    JSON.parse(body);
    const upstream = await fetcher(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(18000),
    });
    const result = await upstream.json();
    if (upstream.status === 202 && result.received === true)
      return json(
        {
          received: true,
          message: "Received for review. Publication and same-day review are not guaranteed.",
        },
        202,
      );
    return json(
      {
        error:
          typeof result.error === "string"
            ? result.error.slice(0, 300)
            : "Receipt is unconfirmed. Retry the same submission.",
      },
      [400, 409, 429, 503].includes(upstream.status) ? upstream.status : 503,
    );
  } catch {
    return json({ error: "Receipt is unconfirmed. Keep this page open and retry the same submission." }, 503);
  }
}
