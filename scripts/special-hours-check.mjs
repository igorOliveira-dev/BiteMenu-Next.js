// node scripts/special-hours-check.mjs — horários especiais por data (src/utils/storeHours.js)
import assert from "node:assert/strict";
import { getNextOpenInfo, isOpenNow, upcomingSpecials } from "../src/utils/storeHours.js";

const tz = "America/Sao_Paulo"; // UTC-3
const at = (isoLocal) => new Date(`${isoLocal}-03:00`);
// 24/12/2026 é quinta, 25/12 sexta
const hours = {
  thu: "18:00-23:00",
  fri: "18:00-23:00",
  sat: "18:00-02:00",
  special: [
    { date: "2026-12-24", hours: "10:00-14:00", message: "Véspera de Natal" },
    { date: "2026-12-25", hours: null, message: "Fechado no Natal" },
  ],
};

assert.equal(isOpenNow(hours, tz, at("2026-12-24T12:00")), true, "horário especial vale");
assert.equal(isOpenNow(hours, tz, at("2026-12-24T19:00")), false, "horário normal não vale na data especial");
assert.equal(isOpenNow(hours, tz, at("2026-12-25T19:00")), false, "data especial fechada");
assert.equal(isOpenNow(hours, tz, at("2026-12-17T19:00")), true, "quinta comum segue o normal");
assert.equal(isOpenNow(hours, tz, at("2026-12-27T01:00")), true, "madrugada de sábado sem especial");
assert.deepEqual(getNextOpenInfo(hours, tz, at("2026-12-24T15:00")), { label: "Sábado", time: "18:00" }, "pula o Natal fechado");
assert.deepEqual(getNextOpenInfo(hours, tz, at("2026-12-23T23:30")), { label: "amanhã", time: "10:00" }, "abre amanhã no especial");

const up = upcomingSpecials(hours, tz, 7, at("2026-12-24T09:00"));
assert.deepEqual(up.map((s) => [s.date, s.offset]), [["2026-12-24", 0], ["2026-12-25", 1]]);
assert.equal(upcomingSpecials(hours, tz, 7, at("2026-12-26T09:00")).length, 0, "datas passadas somem");
console.log("special-hours-check ok");
