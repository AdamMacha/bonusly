"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { isAdminAuthenticated } from "@/lib/auth";
import { ClaimStatus } from "@prisma/client";

export async function updateClaimStatus(formData: FormData) {
  const isAuth = await isAdminAuthenticated();
  if (!isAuth) {
    return { error: "Nemáte oprávnění." };
  }

  const claimId = String(formData.get("claimId") || "");
  const status = String(formData.get("status") || "") as ClaimStatus;
  const adminNote = String(formData.get("adminNote") || "").trim();

  if (!claimId || !Object.values(ClaimStatus).includes(status)) {
    return { error: "Neplatné parametry." };
  }

  await prisma.cashbackClaim.update({
    where: { id: claimId },
    data: {
      status,
      adminNote: adminNote || null,
    },
  });

  revalidatePath("/admin/reklamace");
  revalidatePath("/admin");
  revalidatePath("/reklamace");
  return { success: true };
}
