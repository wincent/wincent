// See `man 1 chmod`.
export type Permission =
  | '7' // Read + Write + Execute.
  | '6' // Read + Write.
  | '5' // Read + Execute.
  | '4' // Read.
  | '3' // Write + Execute.
  | '2' // Write.
  | '1' // Execute.
  | '0'; // No permission.

// See `man 1 chmod`.
export type SpecialPermission =
  | '7' // set-uid + set-gid + Sticky.
  | '6' // set-uid + set-gid.
  | '5' // set-uid + Sticky.
  | '4' // set-uid.
  | '3' // set-gid + Sticky.
  | '2' // set-gid.
  | '1' // Sticky.
  | '0'; // No special permission.

// Mode can be anything from "0000" through "7777".
export type Mode =
  `${SpecialPermission}${Permission}${Permission}${Permission}`;
