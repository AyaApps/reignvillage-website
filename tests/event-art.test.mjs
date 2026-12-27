import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {runInNewContext} from "node:vm";

const art = runInNewContext(readFileSync(new URL("../event-art.js",import.meta.url),"utf8")+"\neventArt");
test("art follows the venue, including region and country, with a non-city fallback",()=>{
  for(const [city,region,country,key] of [
    ["  Seattle ","wa","us","seattle"],["PORTLAND","Oregon","US","portland"],
    ["Los   Angeles","CA","US","los-angeles"],["Miami","florida","US","miami"],
    ["Miami","OK","US","garage"],["Portland","ME","US","garage"],
    ["Seattle","WA","CA","garage"],["Unknown","WA","US","garage"],
  ]) {
    assert.equal(art.background(city,region,country).key,key);
    assert.ok(existsSync(new URL("../assets/flyer-"+key+".webp",import.meta.url)));
  }
});

test("every style keeps user-provided venue, photo and both logos across both layouts",()=>{
  const data={title:"City Drive",club:"Club",venue:"Venue",when:"Dec 26",where:"Tukwila, WA",
    pic:{width:1800,height:900},logo:{width:400,height:300},partner:{width:100,height:200},
    palette:"neon",lettering:"auto",zoom:1,anchor:.5,pan:.5,fit:true};
  for (const style of ["coffee","night","classic"]) for(const story of [true,false]){
    const images=[],labels=[];
    const ctx=new Proxy({drawImage:(...args)=>images.push(args),fillText:t=>labels.push(t),
      createLinearGradient:()=>({addColorStop(){}})}, {get:(obj,k)=>obj[k]??(()=>{})});
    const canvas={getContext:()=>ctx,setAttribute(){}};
    art.render(canvas,data,style,story);
    assert.equal(canvas.height,story?1920:1350);
    assert.equal(images.length,3);
    const photo=images.find(args=>args[0]===data.pic);
    assert.equal(photo[3]/photo[4],2);
    assert.ok(images.some(args=>args[0]===data.logo));
    assert.ok(images.some(args=>args[0]===data.partner));
    assert.ok(labels.some(label=>label.toLowerCase()==="tukwila, wa"));
  }
});
