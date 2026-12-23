import * as r from "../../modulos/regras-casa-combate/scripts/harrow/regras.js";
import assert from "node:assert";
assert.equal(r.cdDoRitual(1,false), 21); assert.equal(r.cdDoRitual(1,true),16); assert.equal(r.cdDoRitual(3,false), 27);
assert.equal(r.custoDoRitual(5), 100); assert.equal(r.custoDoRitual(5,{experiente:true}),50); assert.equal(r.custoDoRitual(5,{experiente:true,baralhoFino:true}),0);
assert.equal(r.grau(30,20,10),3); assert.equal(r.grau(20,20,1),1); assert.equal(r.grau(19,20,20),2); assert.equal(r.grau(9,20,5),0);
assert.equal(r.bonusDoGrau(3),4); assert.equal(r.bonusDoGrau(1),-4); assert.equal(r.bonusDoGrau(0),null);
assert.ok(r.naipeServe("crowns",["perception"])); assert.ok(r.naipeServe("stars",["will"])); assert.ok(!r.naipeServe("keys",["will"]));
assert.equal(r.efeitoDoHarrowCasting("keys",3,true).bonus,2); assert.equal(r.efeitoDoHarrowCasting("hammers",3,true).dano,6);
console.log("ok");
