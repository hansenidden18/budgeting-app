import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { generateCsv } from "@/lib/csv"
import { ExpenseFilterError, parseExpenseQuery } from "@/lib/expense-filters"

export async function GET(request: Request) {
  try {
    const { where, orderBy, year, month } = parseExpenseQuery(new URL(request.url).searchParams, false)
    const expenses = await prisma.expense.findMany({ where, include: { category: true }, orderBy })
    const filename = year && month ? `expenses-${year}-${String(month).padStart(2, "0")}.csv` : "expenses.csv"
    return new NextResponse(generateCsv(expenses), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    if (error instanceof ExpenseFilterError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error("Unable to export expenses", error)
    return NextResponse.json({ error: "Unable to export expenses" }, { status: 500 })
  }
}
