import { isDemoMode } from "@/lib/supabase/env";
import { demoSource } from "./demo/source";
import type { DataSource } from "./source";
import { supabaseSource } from "./supabase/source";

export const currentSource = (): DataSource => (isDemoMode() ? demoSource : supabaseSource);
