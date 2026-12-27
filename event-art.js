// The renderer takes only public flyer fields. No geolocation or remote image generation.
const eventArt = (() => {
  const cities = [
    ["Seattle", "WA", "Washington", "seattle"],
    ["Portland", "OR", "Oregon", "portland"],
    ["Los Angeles", "CA", "California", "los-angeles"],
    ["Miami", "FL", "Florida", "miami"],
  ];
  const normalize = text => text.trim().replace(/\s+/g," ").toLowerCase();
  function background(city, region, country) {
    const match = country.trim().toUpperCase() === "US" && cities.find(([name,abbr,state]) =>
      normalize(city) === normalize(name) && [normalize(abbr),normalize(state)].includes(normalize(region)));
    return match ? {key:match[3],label:match[0]} : {key:"garage",label:"Garage"};
  }

  function render(canvas, data, style, story) {
    const {pic,logo,title,club,when,where,venue} = data;
    const W = 1080, H = story ? 1920 : 1350;
    canvas.height = H;
    const c = canvas.getContext("2d");
    const race = '"Racing Sans One", sans-serif';
    const serif = 'Georgia, "Times New Roman", serif';
    const sans = 'Roboto, sans-serif';
    const inset = story ? 260 : 0;
    function box(x,y,w,h,color) {
      c.fillStyle = color;
      c.fillRect(x,y,w,h);
    }
    // Preserve the full width of stock photography, including the outer edges of cars.
    function photo(x,y,w,h,anchor) {
      if (data.fit) {
        const ratio = Math.min(w/pic.width,h/pic.height);
        const fw=pic.width*ratio, fh=pic.height*ratio;
        const top = y+(h-fh)*(style==="night" ? .77 : .5);
        box(x,y,w,h,"#070d17");
        c.drawImage(pic,x+(w-fw)/2,top,fw,fh);
        return;
      }
      const scale = Math.max(w / pic.width,h / pic.height);
      const sw = w / scale / data.zoom, sh = h / scale / data.zoom;
      c.drawImage(pic,(pic.width-sw)*data.pan,(pic.height-sh)*anchor,sw,sh,x,y,w,h);
    }
    function text(label,x,y,size,width,color,font=race,weight="",align="center") {
      c.textAlign = align;
      c.fillStyle = color;
      c.font = (weight ? weight+" " : "")+size+"px "+font;
      c.fillText(label,x,y,width);
    }
    function titleRows() {
      const words = title.split(/\s+/);
      if (words.length === 1) return words;
      let split = 1;
      for (let i=2; i<words.length; i++) {
        const distance = index => Math.abs(words.slice(0,index).join(" ").length-title.length/2);
        if (distance(i)<distance(split)) split=i;
      }
      return [words.slice(0,split).join(" "),words.slice(split).join(" ")];
    }
    function badge(x,y,size,logo) {
      if (!logo) return;
      const scale = Math.min(size/logo.width,size/logo.height);
      const w = logo.width*scale, h = logo.height*scale;
      c.drawImage(logo,x-w/2,y-h/2,w,h);
    }
    const palettes = {
      neon:["#ff48cb","#52cbff","#9b165f"],ice:["#a8edff","#56aaff","#175d89"],
      gold:["#ffcb55","#ff9566","#8a4900"],red:["#ff695f","#ffa89a","#a62319"],
    };
    const [first,second,dark] = palettes[data.palette] || palettes[style==="night"?"neon":"red"];
    const script = 'Yellowtail, cursive';
    const customFont = data.lettering==="script" ? script : data.lettering==="sport" ? race : null;
    const logos = [logo,data.partner].filter(Boolean);
    const rows = titleRows();


    const bottom = story ? H-355 : H-68;
    if (style === "night") {
      box(0,0,W,H,"#030814");
      const y = story ? 216 : 0;
      const h = story ? 1220 : 1110;
      photo(0,y,W,h,data.anchor);
      const wash = c.createLinearGradient(0,y,0,y+h);
      for (const [stop,color] of [[0,"#030814"],[.29,"#030814a8"],[.52,"#03081400"],[.84,"#03081400"],[1,"#030814"]])
        wash.addColorStop(stop,color);
      box(0,y,W,h,wash);
      // The title and the club marks sit above the car. Night colors are independent of photo placement.
      const glow = c.createLinearGradient(50,0,1030,0);
      glow.addColorStop(0,first);
      glow.addColorStop(1,second);
      c.save();
      c.shadowColor="#020312";
      c.shadowBlur=16;
      logos.forEach((img,i)=>badge(i ? 939 : 141,inset+128,168,img));
      const clubWidth=logos.length ? 570 : 896;
      text(club.toUpperCase(),540,inset+99,50,clubWidth,"white",race);
      box(540-clubWidth/2,inset+126,clubWidth,5,glow);
      c.translate(540,inset+284);
      c.rotate(-.055);
      const brush = customFont !== race;
      const lines = title.length>16 ? rows : [title];
      const height = lines.length>1 ? 124 : 184;
      lines.forEach((row,i)=>{
        const label = brush ? row : row.toUpperCase();
        const lineY = lines.length>1 ? i*111-26 : 45;
        c.shadowColor="#000";
        c.shadowBlur=16;
        text(label,0,lineY+6,height,940,"#040610",brush?script:race);
        c.shadowBlur=6;
        text(label,0,lineY,height,940,"#fff",brush?script:race);
      });
      c.restore();
      const arc = inset+(lines.length>1?417:375);
      c.save();
      c.shadowColor=first;
      c.shadowBlur=24;
      c.beginPath();
      c.moveTo(84,arc+50);
      c.bezierCurveTo(349,arc-24,814,arc-47,1000,arc+4);
      c.bezierCurveTo(783,arc-28,340,arc+2,84,arc+50);
      c.fillStyle=glow;
      c.fill();
      c.restore();
      box(85,bottom-229,910,5,glow);
      text(when.toUpperCase(),540,bottom-146,70,943,"#fff");
      text(venue,540,bottom-69,55,927,"#fff",race);
      text(where.toUpperCase(),540,bottom,46,920,second,sans,"700");
    } else if (style === "coffee") {
      const paper="#fff0cf", ink="#40291c", orange=data.palette==="auto"?"#b84216":dark;
      box(0,0,W,H,paper);
      const top = inset+70;
      text(club.toUpperCase(),540,top,35,logos.length?610:840,orange,sans,"700");
      logos.forEach((img,i)=>badge(i?116:964,top+8,106,img));
      const end = top+280;
      rows.forEach((word,i)=>text(word,540,end-(rows.length-1-i)*133-(rows.length===1?64:0),
        155,955,ink,customFont||serif,customFont?"":i?"italic bold":"bold"));
      const base = bottom-204;
      box(44,end+43,992,base-end-72,orange);
      photo(44,end+36,992,base-end-72,data.anchor);
      text(when,540,bottom-146,53,966,orange,sans,"700");
      text(venue,540,bottom-64,60,950,ink,serif,"bold");
      text(where.toUpperCase(),540,bottom,36,940,ink,sans,"700");
    } else {
      const cream="#f9edcc", green="#073931", red=data.palette==="auto"?"#ff9464":first;
      box(0,0,W,H,green);
      c.strokeStyle=cream;
      c.lineWidth=3;
      c.strokeRect(30,30,W-60,H-60);
      const top = inset+91;
      for (let i=0;i<3;i++) box(58,top-34+i*14,964,8,i===1?cream:red);
      box(218,top-55,644,90,green);
      text(club.toUpperCase(),540,top+2,36,606,cream,sans,"700");
      const label = title;
      const titleEnd = top+208;
      text(customFont===script?title:label,540,titleEnd-27,144,924,cream,customFont||serif,customFont?"":"bold");
      const photoTop=titleEnd+28, photoBottom=bottom-254;
      photo(58,photoTop,964,photoBottom-photoTop,data.anchor);
      logos.forEach((img,i)=>{
        const center=i?921:159;
        box(center-82,photoTop+18,164,164,green);
        badge(center,photoTop+100,146,img);
      });
      for (let i=0;i<48;i++) box(60+i*20,photoBottom+(i%2)*20,20,20,cream);
      text(when.toUpperCase(),540,bottom-135,62,935,cream,race);
      text(venue.toUpperCase(),540,bottom-65,45,920,cream,sans,"700");
      text(where.toUpperCase(),540,bottom-8,39,920,red,sans,"700");
    }
    canvas.setAttribute("aria-label",[title,club,when,venue,where].join(" · "));
  }
  return {render,background};
})();
