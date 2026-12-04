import type { RowSelectionState } from "@tanstack/react-table"
import React, { useState } from "react"
import { DataTable } from "~/components/tables/data-table"
import { Button } from "~/components/ui/button"
import { paymentColumn } from "~/helpers/columns/payment-column"

const DemoPage = () => {
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  return (
    <div className="container mx-auto py-10">
      <DataTable
        columns={paymentColumn.getPaymentColumn()}
        data={[
          {
            id: "728ed52f",
            amount: 100,
            status: "pending",
            email: "m@example.com",
          },
          {
            id: "489e1d42",
            amount: 125,
            status: "processing",
            email: "example@gmail.com",
          },
          {
            id: "a13f8b20",
            amount: 250,
            status: "success",
            email: "nguyenvana@example.com",
          },
          {
            id: "c92d4e61",
            amount: 75,
            status: "failed",
            email: "tranvanb@example.com",
          },
          {
            id: "f4b7a209",
            amount: 320,
            status: "success",
            email: "levanc@example.com",
          },
          {
            id: "6e1a3d85",
            amount: 180,
            status: "pending",
            email: "phamthid@example.com",
          },
          {
            id: "b5039c72",
            amount: 450,
            status: "processing",
            email: "hoangvane@example.com",
          },
          {
            id: "d81f6a34",
            amount: 90,
            status: "failed",
            email: "vothif@example.com",
          },
          {
            id: "2c7e5b19",
            amount: 560,
            status: "success",
            email: "dangvang@example.com",
          },
          {
            id: "e6a4f031",
            amount: 210,
            status: "pending",
            email: "buitranh@example.com",
          },
          {
            id: "e6a4f0231",
            amount: 2120,
            status: "pending",
            email: "bui2tranh@example.com",
          },
        ]}
        rowSelection={rowSelection}
        onRowSelectionChange={setRowSelection}
      />
    </div>
  )
}

export default DemoPage
