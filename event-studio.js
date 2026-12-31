(() => {
  const form = document.querySelector("#organizer-submission");
  if (!form) return;
  const byId = id => document.getElementById(id);
  const field = name => form.elements.namedItem(name);
  const value = name => field(name).value.trim();
  const canvas = byId("create").querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const stock = new Image();
  const pictures = {};
  const buttons = [...form.querySelectorAll("[data-mode]")];
  const upload = field("flyerFile");
  let mode = "create", step = "identity", selected = null, thumbnail = "";
  const message = text => { byId("art-error").textContent = text; };
  const display = id => {
    step = id;
    for (const key of ["identity", "basics", "flyer-step", "review"]) byId(key).hidden = key !== id;
    byId("draft").hidden = id !== "identity" && id !== "basics";
    if (!byId("draft").hidden) scheduleSample();
    byId("send-panel").hidden = id !== "review";
    byId("submission-status").textContent = "";
    const heading = byId(id).querySelector("h1");
    heading.focus({preventScroll:true});
    const top = id === "identity" ? byId("draft") : heading.parentElement;
    top.scrollIntoView({block:"start"});
  };
  const localDate = (stamp, sameDay = false) => {
    // Format the venue's wall clock without shifting it to the host's device zone.
    return new Date(stamp + "Z").toLocaleString("en-US", {
      timeZone:"UTC", ...sameDay ? {} : {month:"short",day:"numeric",year:"numeric"},
      hour:"numeric",minute:"2-digit",
    });
  };
  function details() {
    const start = value("startLocal"), end = value("endLocal");
    const when = !start ? "" : localDate(start) + (end ? " – " + localDate(end, end.slice(0,10) === start.slice(0,10)) : "");
    const where = [value("city"),value("state")].filter(Boolean).join(", ");
    const venue = [value("venueName"),value("address")].filter(Boolean).join(" · ");
    return {when,where,venue};
  }
  const style = () => byId("template").value;
  const story = () => byId("format").value === "story";
  const cityArt = () => eventArt.background(value("city"),value("state"),value("countryCode"));
  function draw(target = canvas, vertical = story()) {
    eventArt.render(target, {
      ...details(), title:value("name"), club:value("organizerName"),
      pic:pictures.photo || stock, logo:pictures.logo, partner:pictures.partner,
      palette:byId("palette").value, lettering:byId("lettering").value,
      fit:!!pictures.photo && byId("fit").checked, zoom:Number(byId("zoom").value)/100, pan:Number(byId("pan").value)/100,
      anchor:Number(byId("tilt").value)/100,
    }, style(), vertical);
    if (target === canvas) {
      byId("pixels").textContent = "1080 × " + canvas.height;
      byId("download").textContent = vertical ? "Download Story PNG" : "Download Feed PNG";
    }
  }
  // The early preview is separate from the export canvas and submission file.
  const sample = byId("sample");
  const example = new Image();
  let frame;
  function scheduleSample() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (byId("draft").hidden || sample.hidden || !example.naturalWidth || !sample.getClientRects().length) return;
      const data = step === "basics" ? details() : {when:"",venue:"",where:""};
      eventArt.render(sample, {
        ...data, title:value("name") || "Your event", club:value("organizerName") || "Your club",
        pic:example, anchor:.85, zoom:1, pan:.5, palette:"auto", lettering:"auto",
      }, "night", false);
    });
  }
  example.onload = scheduleSample;
  example.onerror = () => {
    sample.hidden = true;
    byId("sample-note").textContent = "Sample unavailable. You can still continue.";
  };
  example.src = "/assets/flyer-seattle.webp";
  for (const font of ['64px "Racing Sans One"', '64px Yellowtail']) {
    document.fonts.load(font).then(scheduleSample, scheduleSample);
  }
  window.addEventListener("pageshow", scheduleSample);
  matchMedia("(min-width:900px)").addEventListener("change", scheduleSample);

  function resetFrame() {
    byId("pan").value = 50;
    byId("tilt").value = pictures.photo ? 50 : 85;
    byId("zoom").value = 100;
    byId("fit-option").hidden = !pictures.photo;
    byId("fit").checked = false;
    for (const id of ["zoom","pan","tilt"]) byId(id).disabled = false;
  }
  function refresh() {
    invalidate();
    if (!byId("download").disabled) draw();
    else create();
  }
  for (const id of ["template","format","lettering","palette","pan","tilt","zoom"]) {
    byId(id).oninput = refresh;
  }
  byId("fit").onchange = () => {
    for (const id of ["zoom","pan","tilt"]) byId(id).disabled = byId("fit").checked;
    refresh();
  };
  byId("scene").onchange = () => { invalidate(); resetFrame(); create(); };
  byId("reset-frame").onclick = () => { resetFrame(); refresh(); };
  function invalidate() {
    selected = null;
    field("flyerPermission").checked = false;
    field("flyerDescription").value = "";
  }
  function updateMode(next) {
    if (mode !== next) invalidate();
    if (next !== "create") byId("download").disabled = true;
    mode = next;
    message("");
    for (const button of buttons) {
      const current = mode === button.dataset.mode;
      button.setAttribute("aria-pressed", String(current));
      byId(button.dataset.mode).hidden = !current;
    }
    upload.disabled = mode !== "upload";
  }
  async function work(task) {
    const panel = byId("flyer-step");
    if (panel.disabled) return;
    panel.disabled = true;
    message("");
    try { await task(); return true; }
    catch (error) { message(error instanceof RangeError ? error.message : "Couldn’t prepare this image. Try a smaller JPG or PNG, or skip the flyer."); }
    finally { panel.disabled = false; }
  }
  async function create() {
    byId("download").disabled = true;
    ctx?.clearRect(0,0,1080,canvas.height);
    await work(async () => {
      if (!pictures.photo) {
        const scene = byId("scene");
        const art = scene.value ? {key:scene.value,label:scene.selectedOptions[0].textContent} : cityArt();
        const load = async key => {
          if (stock.dataset.key !== key || !stock.naturalWidth) {
            stock.dataset.key = key;
            stock.src = "/assets/flyer-" + key + ".webp";
          }
          await stock.decode();
        };
        try { await load(art.key); }
        catch { await load("garage"); }
        byId("background").textContent = (stock.dataset.key === "garage" ? "Garage" : art.label) + " · Sample artwork";
      }
      await Promise.all(['64px "Racing Sans One"','64px Yellowtail','700 40px Roboto'].map(font=>document.fonts.load(font)));
      draw();
      byId("download").disabled = false;
    });
  }
  buttons.forEach(button => button.onclick = () => {
    updateMode(button.dataset.mode);
    if (mode === "create") create();
  });
  for (const id of ["photo","logo","partner","upload"]) {
    // Raw editor inputs never belong to the submission form.
    const input = id === "upload" ? upload : document.createElement("input");
    if (id !== "upload") {
      input.type = "file";
      input.accept = "image/jpeg,image/png,image/webp";
      byId(id).onclick = () => input.click();
      byId("reset-"+id).onclick = () => {
        delete pictures[id];
        if (id === "photo") resetFrame();
        input.value = "";
        byId("reset-"+id).hidden = true;
        byId("scene").disabled = byId("background").hidden = !!pictures.photo;
        invalidate();
        create();
      };
    }
    input.addEventListener("change", () => work(async () => {
      const file = input.files[0];
      invalidate();
      const isFlyer = id === "upload";
      if (isFlyer) {
        byId("uploaded").hidden = true;
        delete pictures.upload;
      }
      if (!file) return;
      const url = URL.createObjectURL(file);
      try {
        if (file.size > (isFlyer ? 4 : 12)*1024*1024 ||
            !["image/jpeg","image/png",...isFlyer ? [] : ["image/webp"]].includes(file.type))
          throw new RangeError(isFlyer ? "Choose a JPG or PNG up to 4 MiB." : "Choose a JPG, PNG or WebP up to 12 MiB.");
        const img = new Image();
        img.src = url;
        await img.decode();
        if (img.width * img.height > 20000000) throw new RangeError("Choose an image up to 20 megapixels.");
        if (isFlyer) {
          if (img.width < 400 || img.height < 500 || Math.abs(img.width/img.height-.8)>=.002)
            throw new RangeError("Choose a 4:5 portrait flyer at least 400 × 500 pixels.");
          byId("uploaded").src = url;
          await byId("uploaded").decode();
          byId("uploaded").hidden = false;
        } else {
          byId("reset-"+id).hidden = false;
          if (id === "photo") byId("scene").disabled = byId("background").hidden = true;
        }
        pictures[id] = img;
        if (id === "photo") resetFrame();
      } catch (error) {
        input.value = "";
        throw error;
      } finally { URL.revokeObjectURL(url); }
    }).then(ok => { if (ok && mode === "create" && pictures[id]) create(); }));
  }
  byId("download").onclick = () => {
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = (value("name").toLowerCase().replace(/[^a-z0-9]+/g,"-") || "event")+"-"+value("startLocal").slice(0,10)+"-"+style()+"-"+byId("format").value+".png";
    link.click();
  };
  byId("draft").oninput = () => {
    scheduleSample();
    invalidate();
    field("endLocal").setCustomValidity("");
    field("timeZone").setCustomValidity("");
  };
  form.addEventListener("keydown", event => {
    if (!byId("draft").hidden && event.key === "Enter" && event.target.tagName === "INPUT" && !event.isComposing) {
      event.preventDefault();
      byId(step === "identity" ? "to-place" : "to-flyer").click();
    }
  });
  function validateFields(id) {
    for (const item of byId(id).querySelectorAll("input,select,textarea")) {
      if (item.type === "text") item.value = item.value.trim();
      if (!item.checkValidity()) {
        if (item.closest("details")) item.closest("details").open = true;
        item.reportValidity();
        return false;
      }
    }
    return true;
  }
  byId("to-place").onclick = () => {
    if (validateFields("identity")) display("basics");
  };
  byId("edit-name").onclick = () => display("identity");
  byId("to-flyer").onclick = () => {
    const end = field("endLocal"), zone = field("timeZone");
    const country = value("countryCode").toUpperCase();
    const tz = zone.value === "other" ? value("otherTimeZone") : zone.value;
    let validZone = true;
    try { Intl.DateTimeFormat("en",{timeZone:tz}); } catch { validZone = false; }
    zone.setCustomValidity(!validZone ? "Select a valid venue time zone." :
      ["UK","GB"].includes(country) && tz !== "Europe/London" ? "Choose Europe/London for a UK venue." : "");
    end.setCustomValidity(end.value && end.value <= value("startLocal") ? "Choose an end after the start." : "");
    if (!validateFields("basics")) return;
    display("flyer-step");
    if (mode === "create") create();
  };
  byId("edit-event").onclick = () => display("basics");
  byId("edit-flyer").onclick = () => display("flyer-step");
  byId("to-review").onclick = () => work(async () => {
    if (mode === "create" && byId("download").disabled) throw new RangeError("Choose a photo, upload a flyer or skip this step.");
    if (mode === "upload" && !pictures.upload) throw new RangeError("Choose your flyer or select Skip.");
    const withArt = mode !== "skip";
    selected = mode === "upload" ? upload.files[0] : null;
    if (mode === "create") {
      // Review accepts only 4:5. Render offscreen so a Story download stays selected.
      const feed = document.createElement("canvas");
      feed.width = 1080;
      draw(feed,false);
      const blob = await new Promise(resolve => feed.toBlob(resolve,"image/jpeg",.92));
      if (!blob || blob.size > 4194304) throw new RangeError("Try a simpler image or skip this step.");
      selected = new File([blob],"flyer.jpg",{type:"image/jpeg"});
      if (!value("flyerDescription")) field("flyerDescription").value = canvas.getAttribute("aria-label").slice(0,1000);
    }
    byId("flyer-details").hidden = !withArt;
    for (const name of ["flyerDescription","flyerPermission"]) {
      field(name).required = withArt;
      field(name).disabled = !withArt;
    }
    const img = byId("summary").querySelector("img");
    if (thumbnail) URL.revokeObjectURL(thumbnail);
    img.hidden = !withArt;
    if (withArt) img.src = thumbnail = URL.createObjectURL(selected);
    const {when,venue,where} = details(), heading = document.createElement("strong");
    heading.textContent = value("name");
    const zone = value("timeZone") === "other" ? value("otherTimeZone") : value("timeZone");
    byId("summary").querySelector("div").replaceChildren(heading,"\n"+[value("organizerName"),when,zone,venue,where,
      value("admissionDetails"),value("description")].filter(Boolean).join("\n"));
    display("review");
  });
  form.addEventListener("submit", event => {
    if (step !== "review") {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },true);
  form.addEventListener("formdata", event => {
    if (selected) event.formData.set("flyerFile",selected);
    else event.formData.delete("flyerFile");
  });
  field("sourceUrl").placeholder = "https://www.instagram.com/yourclub/";
  field("countryCode").pattern = "[a-zA-Z]{2}";
  field("sourceUrl").pattern = "https://.+";
  resetFrame();
  updateMode(mode);
})();
