import { useEffect, useRef, useState } from 'react';

/** Preview list movement locally and commit a single history/settings edit on release. */
export function useReorderableList(savedOrder: string[], onCommit: (order: string[]) => void) {
  const [order, setOrder] = useState(savedOrder);
  const orderRef = useRef(savedOrder);

  useEffect(() => {
    setOrder(savedOrder);
    orderRef.current = savedOrder;
  }, [savedOrder]);

  const handleReorder = (newOrder: string[]) => {
    orderRef.current = newOrder;
    setOrder(newOrder);
  };

  const handleDragEnd = () => {
    if (
      orderRef.current.some((id, index) => id !== savedOrder[index]) ||
      orderRef.current.length !== savedOrder.length
    ) {
      onCommit(orderRef.current);
    }
  };

  return { handleDragEnd, handleReorder, order };
}
