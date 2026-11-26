import { getPaymentGateway } from "@/lib/payments";

// Reserved endpoint for official MTN MoMo / Airtel Money API callbacks.
//
// No provider API is integrated yet, so this endpoint accepts nothing and changes
// nothing: it always answers 501. Payments are confirmed only by an administrator.
// See src/lib/payments.ts for how to add a real integration.
export async function POST(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const gateway = getPaymentGateway(provider.toUpperCase());
  if (!gateway) {
    return Response.json({ error: "Automatic payment confirmation is not enabled for this provider." }, { status: 501 });
  }
  const result = await gateway.handleCallback(req);
  return Response.json(result.body, { status: result.status });
}
