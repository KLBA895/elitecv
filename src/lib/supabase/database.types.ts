import type { Database as LocalDatabase } from "./generated/local.types";
import type { Database as LegacyDatabase } from "./generated/legacy.types";

type LocalPublic = LocalDatabase["public"];
type LegacyPublic = LegacyDatabase["public"];

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: LegacyDatabase["__InternalSupabase"];

  public: {
    Tables:
      LocalPublic["Tables"] &
      LegacyPublic["Tables"];

    Views:
      LocalPublic["Views"] &
      LegacyPublic["Views"];

    Functions:
      LocalPublic["Functions"] &
      LegacyPublic["Functions"] & {
        admin_update_service_order: {
          Args: {
            p_order_id: string;
            p_actor_id: string;
            p_update_processing_status: boolean;
            p_processing_status: string | null;
            p_update_internal_notes: boolean;
            p_internal_notes: string | null;
            p_update_assigned_to: boolean;
            p_assigned_to: string | null;
          };
          Returns: Json;
        };
      };

    Enums:
      LocalPublic["Enums"] &
      LegacyPublic["Enums"];

    CompositeTypes:
      LocalPublic["CompositeTypes"] &
      LegacyPublic["CompositeTypes"];
  };
};