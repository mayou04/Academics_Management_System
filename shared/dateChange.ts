export type DateMode = "real" | "manual";

export interface DateChangePayload {
  previous: Date;
  current: Date;
  mode: DateMode;
}
