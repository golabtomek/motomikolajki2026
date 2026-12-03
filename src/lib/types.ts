export type Role = "admin" | "controller";

export type Profile = {
  id: string;
  login: string;
  display_name: string | null;
  role: Role;
  created_at: string;
};

export type Room = {
  id: string;
  name: string;
  capacity: number;
  count: number;
  version: number;
  sort_order: number;
};

export const ROOM_COLUMNS = "id,name,capacity,count,version,sort_order";
