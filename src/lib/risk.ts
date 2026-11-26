const THINNERS = ["warfarin", "acenocoumarol", "apixaban", "rivaroxaban", "dabigatran", "heparin", "clopidogrel", "aspirin"];

/** Whether a medicine name is a blood thinner, for the chart header, overview and check in card. */
export const isBloodThinner = (name: string) => THINNERS.some((x) => name.toLowerCase().includes(x));
