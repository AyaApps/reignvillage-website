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
  let artwork, finishedFile, finishedURL;
  let mode = "create", step = "identity", selected = null, thumbnail = "";
  const message = text => { byId(byId("draft").hidden ? "art-error" : "draft-error").textContent = text; };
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
  const chooseDraft = byId("choose-draft-photo");
  const chooseFlyer = byId("choose-draft-flyer");
  function scheduleSample() {
    const custom = !!pictures.photo;
    const finished = mode === "upload" && !!finishedFile;
    sample.hidden = finished || (!custom && example.complete && !example.naturalWidth);
    byId("draft-flyer").hidden = !finished;
    const note = byId("sample-note");
    const label = finished ? "Your flyer · No added text" : custom ? "Your photo" :
      sample.hidden ? "No preview" : "Sample preview";
    if (note.textContent !== label) note.textContent = label;
    note.toggleAttribute("data-ready", finished || custom);
    chooseDraft.querySelector("span").textContent = custom && !finished ? "Change photo" : "Use photo";
    chooseFlyer.querySelector("span").textContent = finished ? "Change flyer" : "Use flyer";
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (byId("draft").hidden || sample.hidden || (!custom && !example.naturalWidth) || !sample.getClientRects().length) return;
      const data = step === "basics" ? details() : {when:"",venue:"",where:""};
      eventArt.render(sample, {
        ...data, title:value("name") || "Your event", club:value("organizerName") || "Your club",
        pic:pictures.photo || example, anchor:custom ? Number(byId("tilt").value)/100 : .85,
        zoom:Number(byId("zoom").value)/100, pan:Number(byId("pan").value)/100,
        fit:custom && byId("fit").checked, palette:"auto", lettering:"auto",
      }, "night", false);
    });
  }
  example.onload = scheduleSample;
  example.onerror = scheduleSample;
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

  }
  async function work(task) {
    const panel = byId("flyer-step");
    if (panel.disabled) return;
    const draft = !byId("draft").hidden;
    if (draft) chooseFlyer.disabled = chooseDraft.disabled = byId("to-place").disabled = byId("to-flyer").disabled = byId("edit-name").disabled = true;
    panel.disabled = true;
    message("");
    try { await task(); return true; }
    catch (error) { message(error instanceof RangeError ? error.message : "Couldn’t prepare this image. Try a smaller JPG or PNG, or skip the flyer."); }
    finally {
      panel.disabled = false;
      if (draft) chooseFlyer.disabled = chooseDraft.disabled = byId("to-place").disabled = byId("to-flyer").disabled = byId("edit-name").disabled = false;
    }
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
  // Fit the entire design to the review format. Never run a finished flyer
  // through the title, branding, logo or cropping layers of the photo editor.
  async function prepareFlyer(img) {
    const frame = document.createElement("canvas");
    frame.width = 1080;
    frame.height = 1350;
    const c = frame.getContext("2d");
    const scale = Math.min(frame.width/img.width, frame.height/img.height);
    const w = img.width*scale, h = img.height*scale;
    c.fillStyle = "#000";
    c.fillRect(0,0,frame.width,frame.height);
    c.fillStyle = "#fff";
    c.fillRect((frame.width-w)/2,(frame.height-h)/2,w,h);
    c.drawImage(img,(frame.width-w)/2,(frame.height-h)/2,w,h);
    const blob = await new Promise(resolve => frame.toBlob(resolve,"image/jpeg",.95));
    if (!blob || blob.size > 4194304) throw new RangeError("Try a smaller flyer.");
    return new File([blob],"flyer.jpg",{type:"image/jpeg"});
  }

  function clearFlyer() {
    if (finishedURL) URL.revokeObjectURL(finishedURL);
    finishedFile = finishedURL = undefined;
    for (const id of ["draft-flyer","uploaded"]) {
      byId(id).hidden = true;
      byId(id).removeAttribute("src");
    }
    byId("pick-flyer").textContent = "Choose flyer";
  }

  async function applyArtwork(img, asFlyer) {
    const file = asFlyer && (img !== artwork || !finishedFile) ? await prepareFlyer(img) : null;
    if (img !== artwork) {
      clearFlyer();
      delete pictures.photo;
      artwork = img;
    }
    if (file) {
      finishedFile = file;
      finishedURL = URL.createObjectURL(file);
      byId("uploaded").src = byId("draft-flyer").src = finishedURL;
      byId("uploaded").hidden = false;
      byId("pick-flyer").textContent = "Change flyer";
    }
    if (!asFlyer) pictures.photo = img;
    byId("reset-photo").hidden = !pictures.photo;
    byId("scene").disabled = byId("background").hidden = !!pictures.photo;
    resetFrame();
    invalidate();
    updateMode(asFlyer ? "upload" : "create");
    scheduleSample();
  }

  // Only the reviewed output is attached to FormData. Keep one local source
  // so the alternate action can reinterpret it without another file selection.
  const pickers = {};
  for (const id of ["photo","logo","partner","upload"]) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp";
    pickers[id] = () => input.click();
    if (id !== "upload") {
      byId(id).onclick = pickers[id];
      byId("reset-"+id).onclick = () => {
        delete pictures[id];
        if (id === "photo") {
          artwork = undefined;
          clearFlyer();
          resetFrame();
          byId("scene").disabled = byId("background").hidden = false;
        }
        byId("reset-"+id).hidden = true;
        invalidate();
        create();
      };
    }
    input.onchange = () => work(async () => {
      const file = input.files[0];
      input.value = "";
      if (!file) return;
      if (file.size > 12*1024*1024 || !["image/jpeg","image/png","image/webp"].includes(file.type))
        throw new RangeError("Choose a JPG, PNG or WebP up to 12 MiB.");
      const url = URL.createObjectURL(file);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        if (img.width * img.height > 20000000) throw new RangeError("Choose an image up to 20 megapixels.");
        if (id === "photo" || id === "upload") await applyArtwork(img, id === "upload");
        else {
          pictures[id] = img;
          byId("reset-"+id).hidden = false;
          invalidate();
        }
      } finally { URL.revokeObjectURL(url); }
    }).then(ok => { if (ok && step === "flyer-step" && mode === "create") create(); });
  }
  byId("pick-flyer").onclick = pickers.upload;
  chooseDraft.onclick = () => {
    if (artwork && (mode === "upload" || !pictures.photo)) work(() => applyArtwork(artwork,false));
    else pickers.photo();
  };
  chooseFlyer.onclick = () => {
    if (artwork && (mode !== "upload" || !finishedFile)) work(() => applyArtwork(artwork,true));
    else pickers.upload();
  };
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
    if (mode === "upload" && !finishedFile) throw new RangeError("Choose your flyer or select Skip.");
    const withArt = mode !== "skip";
    selected = mode === "upload" ? finishedFile : null;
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
