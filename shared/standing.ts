import { Standing } from "../types/enums";

const standingTable = {
  [Standing.Freshman]: 1,
  [Standing.Sophomore]: 2,
  [Standing.Junior]: 3,
  [Standing.Senior]: 4,
};

export function standingRank(standing: Standing) {
  return standingTable[standing];
}
