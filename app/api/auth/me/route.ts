import {getCurrentUser} from "@/lib/auth";import {fail,ok} from "@/lib/api";
export async function GET(){const user=await getCurrentUser();return user?ok(user):fail("Not authenticated",401)}
