import { useForm } from "react-hook-form";
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import { toast } from "react-toastify";
import { useEffect, useState } from "react";
import { apiClient } from "../../lib/apiClient";

// Accepts 0803..., 803..., 234803... and +234803... style Nigerian mobile numbers.
const NIGERIAN_PHONE = /^(?:\+?234|0)?[789]\d{9}$/;

const ShipmentForm = ({ orderData, buttonClassName }) => {
  const [shipmentModalOpen, setShipmentModalOpen] = useState(false);
  const [shipmentProcessing, setShipmentProcessing] = useState(false);
  const [drivers, setDrivers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [driverMode, setDriverMode] = useState("existing"); // "existing" | "phone"
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
    setValue,
  } = useForm({
    defaultValues: {
      driverId: "",
      driverPhone: "",
      driverName: "",
      supplierId: "",
      carrierNumber: "",
      estimatedDeliveryDate:
        orderData &&
        new Date(
          new Date(orderData.createdAt).setDate(
            new Date(orderData.createdAt).getDate() + 1
          )
        )
          .toISOString()
          .slice(0, 10),
      route: "",
      cost: "",
      deliveredAt: "",
    },
  });

  useEffect(() => {
    const fetchDrivers = async () => {
      try {
        const res = await apiClient.get("/supply-chain/drivers", {
          params: { filter: { available: true }, limit: 1000, page: 1 },
        });

        setDrivers(res.data?.data || []);
      } catch (err) {
        console.error(err);
        toast.error("Failed to fetch drivers");
      }
    };
    const fetchSuppliers = async () => {
      try {
        const res = await apiClient.get("/suppliers", { params: { limit: 100, page: 1 } });
        // The backend rejects suspended suppliers, so do not offer them.
        setSuppliers((res.data?.data || []).filter((supplier) => supplier.status !== "suspended"));
      } catch (err) {
        console.error(err);
        toast.error("Failed to fetch suppliers");
      }
    };
    fetchDrivers();
    fetchSuppliers();
  }, []);

  const switchDriverMode = (mode) => {
    setDriverMode(mode);
    // The backend rejects a request with both driverId and driverPhone.
    setValue("driverId", "");
    setValue("driverPhone", "");
    setValue("driverName", "");
  };

  const onSubmit = async (data) => {
    try {
      setShipmentProcessing(true);
      const payload = {
        orderId: orderData.id,
        supplierId: data.supplierId || undefined,
        driverId: driverMode === "existing" ? data.driverId || undefined : undefined,
        driverPhone: driverMode === "phone" ? data.driverPhone.trim() || undefined : undefined,
        driverName: driverMode === "phone" ? data.driverName.trim() || undefined : undefined,
        carrierNumber: data.carrierNumber || undefined,
        estimatedDeliveryDate: data.estimatedDeliveryDate || undefined,
        route: data.route || undefined,
        cost: Number(data.cost),
        deliveredAt: data.deliveredAt || undefined,
      };
      await apiClient.post("/supply-chain/shipments", payload);
      toast.success("Order shipped");
      setShipmentModalOpen(false);
      setDriverMode("existing");
      reset();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setShipmentProcessing(false);
    }
  };

  return (
    <>
      <button
        className={
          buttonClassName ||
          "w-full border border-[#6c757d] rounded-lg py-3 my-5 hover:bg-gray-200 hover:border-none"
        }
        onClick={() => setShipmentModalOpen(true)}
        disabled={shipmentProcessing || orderData?.status == "shipped"}
      >
        Ship order
      </button>
      <Dialog
        open={shipmentModalOpen}
        onClose={setShipmentModalOpen}
        className="relative z-50"
      >
        <DialogBackdrop className="fixed inset-0 bg-black/30" />
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <DialogPanel className="bg-white rounded-lg shadow-lg p-8 w-full max-w-md">
            <DialogTitle className="text-lg font-bold mb-4">
              Create Shipment
            </DialogTitle>
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="flex flex-col gap-4"
            >
              <div>
                <label className="block text-sm font-medium mb-1">Supplier</label>
                <select
                  {...register("supplierId")}
                  className="border rounded px-3 py-2 w-full"
                >
                  <option value="">No supplier</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="block text-sm font-medium">Driver</label>
                  <button
                    type="button"
                    onClick={() => switchDriverMode(driverMode === "existing" ? "phone" : "existing")}
                    className="text-xs font-medium text-[#008f45] hover:underline"
                  >
                    {driverMode === "existing" ? "Use a phone number instead" : "Pick an existing driver"}
                  </button>
                </div>
                {driverMode === "existing" ? (
                  <select
                    {...register("driverId")}
                    className="border rounded px-3 py-2 w-full"
                    defaultValue=""
                  >
                    <option value="">No driver yet</option>
                    {drivers.map((driver) => (
                      <option key={driver.id} value={driver.id}>
                        {driver.name || driver.phone || "Unnamed driver"}
                        {driver.name && driver.phone ? ` - ${driver.phone}` : ""}
                        {driver.vehicleType ? ` (${driver.vehicleType})` : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="flex flex-col gap-2">
                    <input
                      type="tel"
                      {...register("driverPhone", {
                        required: "Driver phone number is required",
                        validate: (value) =>
                          NIGERIAN_PHONE.test(value.replace(/[\s-]/g, "")) ||
                          "Enter a valid Nigerian phone number",
                        setValueAs: (value) => value.replace(/[\s-]/g, ""),
                      })}
                      className="border rounded px-3 py-2 w-full"
                      placeholder="Driver phone, e.g. 08031234567"
                    />
                    {errors.driverPhone && (
                      <span className="text-xs text-red-600">{errors.driverPhone.message}</span>
                    )}
                    <input
                      type="text"
                      {...register("driverName")}
                      className="border rounded px-3 py-2 w-full"
                      placeholder="Driver name (optional)"
                    />
                    <p className="text-xs text-gray-500">
                      An existing driver with this number is reused. Otherwise a new driver is created.
                    </p>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Carrier Number
                </label>
                <input
                  type="text"
                  {...register("carrierNumber")}
                  className="border rounded px-3 py-2 w-full"
                  placeholder="Carrier Number"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Estimated Delivery Date{" "}
                  <span className="text-xs text-red-600">*</span>
                </label>
                <input
                  type="date"
                  {...register("estimatedDeliveryDate")}
                  className="border rounded px-3 py-2 w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Route</label>
                <input
                  type="text"
                  {...register("route")}
                  className="border rounded px-3 py-2 w-full"
                  placeholder="Shipping Route"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Cost</label>
                <input
                  type="number"
                  {...register("cost", {
                    required: "Cost is required",
                    min: {
                      value: 0,
                      message: "Cost must be >= 0",
                    },
                  })}
                  className="border rounded px-3 py-2 w-full"
                  placeholder="Shipping Cost"
                  min={0}
                />
                {errors.cost && (
                  <span className="text-xs text-red-600">
                    {errors.cost.message}
                  </span>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Delivered At
                </label>
                <input
                  type="date"
                  {...register("deliveredAt")}
                  className="border rounded px-3 py-2 w-full"
                />
              </div>
              <button
                type="submit"
                className="bg-[#61BF75] text-white py-2 rounded-lg font-semibold mt-2 disabled:opacity-60"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Processing..." : "Submit Shipment"}
              </button>
              <button
                type="button"
                className="bg-gray-200 text-gray-700 py-2 rounded-lg font-semibold mt-2"
                onClick={() => setShipmentModalOpen(false)}
              >
                Cancel
              </button>
            </form>
          </DialogPanel>
        </div>
      </Dialog>
    </>
  );
};

export default ShipmentForm;
