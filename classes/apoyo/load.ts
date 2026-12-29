// Cuenta en la base del app lo que resume `summary.ts`. SÓLO LEE. null si la prueba ya no está en el
// registro (se cerró) o todavía no empezó.
import { appConnection } from "../appdb";
import { readAbTests } from "../abtests";
import { APOYO_STEPS, type ApoyoSnapshot, type Arm, type ArmCounts } from "./summary";

const ARMS: Arm[] = ["a", "b"];

export async function loadApoyo(now = new Date()): Promise<ApoyoSnapshot | null> {
  const test = readAbTests().find((t) => t.id === "apoyo");
  const today = new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
  if (!test || today < test.startsOn) return null;
  const { db } = await appConnection().asPromise();
  if (!db) throw new Error("sin conexión a la base del app");

  const days = await db
    .collection("apoyosteps")
    .find({ day: { $gte: test.startsOn, $lte: test.endsOn } })
    .toArray();
  // Una orden es de la prueba por el brazo que guardó, y cuenta sólo si vino del aviso: el veredicto
  // divide por avisos vistos. Pagó si algún pago suyo quedó aprobado. La base es MongoDB 4.4: un
  // $lookup con localField y pipeline a la vez no existe ahí.
  const orders = await db
    .collection("adfreeorders")
    .aggregate<{ _id: Arm; orders: number; paid: number }>([
      { $match: { arm: { $in: ARMS }, origin: "bloqueador" } },
      {
        $lookup: {
          from: "adfreedonations",
          localField: "_id",
          foreignField: "orderId",
          as: "payments",
        },
      },
      {
        $group: {
          _id: "$arm",
          orders: { $sum: 1 },
          paid: { $sum: { $cond: [{ $in: ["approved", "$payments.status"] }, 1, 0] } },
        },
      },
    ])
    .toArray();

  const countsOf = (arm: Arm): ArmCounts => {
    const steps = Object.fromEntries(
      APOYO_STEPS.map((step) => [
        step,
        days.filter((d) => d.arm === arm).reduce((sum, d) => sum + (Number(d.steps?.[step]) || 0), 0),
      ])
    ) as ArmCounts["steps"];
    const row = orders.find((o) => o._id === arm);
    return { steps, orders: row?.orders ?? 0, paid: row?.paid ?? 0 };
  };
  return { today, test: { startsOn: test.startsOn, endsOn: test.endsOn }, arms: { a: countsOf("a"), b: countsOf("b") } };
}
