import { test } from "node:test";
import assert from "node:assert/strict";
import { handleSubmission, submissionPage } from "../event-server/submission.mjs";
import { prepare, readPublicEvents, database } from "../event-server/source.mjs";
import { selection } from "../event-server/selection.mjs";
const env = { EVENT_SUBMISSIONS_ENABLED: "true", EVENT_SUBMISSION_SITE_KEY: "public-key" };
const request = (body = "{}", origin = "https://reignvillage.com") =>
  new Request("https://reignvillage.com/events/submit/", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body,
  });
test("form stays on RevvRadar; legacy navigation redirects without redirecting POST", async () => {
  for (const domain of ["reignvillage.com", "www.reignvillage.com", "www.revvradar.com"])
    for (const method of ["GET", "HEAD"]) {
      const response = await handleSubmission(new Request(`https://${domain}/events/submit/?utm_source=instagram`, { method }), env);
      assert.equal(response.status, 308);
      assert.equal(response.headers.get("Location"), "https://revvradar.com/events/submit/?utm_source=instagram");
      assert.equal(response.headers.get("Cache-Control"), "no-store");
    }
  const response = await handleSubmission(new Request("https://revvradar.com/events/submit/"), env);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /id="organizer-submission"/);
  assert.match(html, /rel="canonical" href="https:\/\/revvradar.com\/events\/submit\/"/);
  assert.match(html, /property="og:url" content="https:\/\/revvradar.com\/events\/submit\/"/);
  assert.equal(await (await handleSubmission(new Request("https://revvradar.com/events/submit/", {method:"HEAD"}),env)).text(), "");
  for (const domain of ["revvradar.com", "reignvillage.com"]) {
    const url = `https://${domain}/events/submit/`;
    const post = (origin) => new Request(url, {method:"POST", headers:{Origin:origin,"Content-Type":"application/json"},body:"{}"});
    let calls = 0;
    const upstream = async () => {calls++; return Response.json({received:true},{status:202});};
    assert.equal((await handleSubmission(post(`https://${domain}`),env,upstream)).status,202);
    assert.equal((await handleSubmission(post("https://evil.example"),env,upstream)).status,400);
    assert.equal(calls,1);
  }
});
test("disabled intake fails closed and form explains conduct and review limits", async () => {
  assert.equal((await handleSubmission(request())).status, 503);
  assert.match(submissionPage(), /temporarily unavailable/);
  const html = submissionPage('a"<script>');
  assert.match(html, /street takeovers/);
  assert.match(html, /Listings are reviewed/);
  assert.match(html, /id="submission-received"[^>]*hidden/);
  assert.match(html, /kept for 90 days/);
  assert.match(html, /a&quot;&lt;script&gt;/);
  assert.match(html, /Your email \(private\)/);
  for (const name of ["description", "address", "endLocal", "admissionDetails", "flyerFile", "flyerDescription", "flyerPermission"])
    assert.doesNotMatch(html, new RegExp(`<(?:input|textarea)[^>]*name="${name}"[^>]*required`));
  for (const name of ["name", "contactEmail", "sourceUrl", "startLocal", "venueAuthorized"])
    assert.match(html, new RegExp(`<input[^>]*name="${name}"[^>]*required`));
  assert.match(html, /Leave optional fields blank/);
  assert.match(html, /Flyer \(optional\)/);
  assert.match(html, /id="flyer-details" hidden/);
});
test("intake proxy rejects cross-origin, oversized and malformed bodies before transport", async () => {
  let calls = 0;
  const fetcher = async () => {
    calls++;
    throw Error();
  };
  assert.equal((await handleSubmission(request("{}", "https://evil.example"), env, fetcher)).status, 400);
  assert.equal((await handleSubmission(request("x".repeat(5_610_001)), env, fetcher)).status, 413);
  assert.equal((await handleSubmission(request("{"), env, fetcher)).status, 503);
  assert.equal(calls, 0);
});
test("intake reports success only with confirmed receipt; failures stay retryable", async () => {
  const okay = await handleSubmission(request(), env, async () =>
    Response.json({ received: true }, { status: 202 }),
  );
  assert.equal(okay.status, 202);
  assert.equal((await okay.json()).received, true);
  const bad = await handleSubmission(request(), env, async () =>
    Response.json({ received: false }, { status: 200 }),
  );
  assert.equal(bad.status, 503);
});
test("dynamic feed reads only public allowlist and makes reviewed submissions discoverable", async () => {
  const data = {
    name: "Example",
    description: "Description",
    city: "Tacoma",
    state: "WA",
    countryCode: "US",
    address: "1 Main St",
    timeZone: "America/Los_Angeles",
    isVerified: true,
    websiteApproved: true,
    startDate: "2026-10-20T17:00:00Z",
    endDate: "2026-10-20T19:00:00Z",
    sourceUrl: "https://example.com",
    contactEmail: "private@example.com",
  };
  let calls = 0;
  const fetcher = async (url, opts) => {
    calls++;
    if (calls === 1) return Response.json(selection.map((x) => ({ missing: `${database}/events/${x.id}` })));
    assert(!opts.body.includes("contactEmail"));
    return Response.json([
      {
        document: {
          name: `${database}/events/organizer-example`,
          fields: Object.fromEntries(
            Object.entries(data).map(([k, v]) => [
              k,
              typeof v === "boolean" ? { booleanValue: v } : { stringValue: v },
            ]),
          ),
        },
      },
    ]);
  };
  const docs = await readPublicEvents(fetcher, true);
  assert.equal(docs[0].data.contactEmail, undefined);
  assert.equal(prepare(docs, new Date("2026-10-11")).events[0].countryCode, "US");
});

test("studio offers optional artwork before private fields and keeps a single protected submission", () => {
  const html = submissionPage("test-key");
  assert.deepEqual([...html.matchAll(/data-mode="(\w+)"/g)].map(m => m[1]), ["upload","create","skip"]);
  assert.match(html, /canvas width="1080" height="1350"/);
  assert.match(html, /Europe\/London/);
  assert.equal(html.match(/<form /g).length, 1);
  assert.equal(html.match(/class="cf-turnstile"/g).length, 1);
  assert.ok(html.indexOf('id="download"') < html.indexOf('name="contactEmail"'));
  assert.match(html, /name="permissionDetails"[^>]*required/);
  assert.match(html, /name="flyerPermission"[^>]*disabled/);
  assert.doesNotMatch(submissionPage(), /event-studio.js|id="download"/);
});

test("hosts start with only two fields and progress to review before sending", () => {
  const html = submissionPage("test-key");
  const first = html.split('id="identity">')[1].split("</fieldset>")[0];
  assert.deepEqual([...first.matchAll(/name="(\w+)"/g)].map(match => match[1]), ["name","organizerName"]);
  assert.deepEqual(html.match(/Step \d of 4/g), [1,2,3,4].map(n => "Step "+n+" of 4"));
  for (const id of ["basics","flyer-step","review","send-panel"]) assert.ok(html.includes('id="'+id+'" hidden'));
  assert.equal(html.match(/type="submit"/g).length,1);
});

test("draft offers both artwork paths without submitting the original file", () => {
  const html = submissionPage("test-key");
  assert.match(html, /id="choose-draft-photo"[\s\S]*Use photo[\s\S]*id="choose-draft-flyer"[\s\S]*Use flyer[\s\S]*id="flyer-step"/);
  assert.match(html, /id="draft-flyer"[^>]*hidden/);
  assert.doesNotMatch(html, /type="file"/);
});
