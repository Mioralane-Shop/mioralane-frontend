"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orderService } from "@/services/order.service";
import type { CreateOrderPayload, OrderStatus } from "@/types/order";

/** Statuses that are terminal — no further changes expected, polling can stop. */
const TERMINAL_STATUSES = new Set<OrderStatus>(["delivered", "cancelled"]);

export function useOrders() {
  return useQuery({
    queryKey: ["orders"],
    queryFn: () => orderService.getMine(),
  });
}

export function useOrder(orderId: string) {
  return useQuery({
    queryKey: ["orders", orderId],
    queryFn: () => orderService.getById(orderId),
    enabled: !!orderId,
    // Poll every 30 seconds until the order reaches a terminal state so
    // customers see status changes made by admins without a manual refresh.
    refetchInterval: (query) => {
      const order = query.state.data;
      const status: OrderStatus | undefined = order?.orderStatus ?? order?.status;
      if (!order || (status && TERMINAL_STATUSES.has(status))) {
        return false;
      }
      return 30_000;
    },
  });
}

export function useCreateOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateOrderPayload) => orderService.create(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}
