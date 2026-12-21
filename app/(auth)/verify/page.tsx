import VerifyForm from "@/components/forms/verify";
import { Suspense } from "react";

const VerifyPage = () => {
  return (
    <div className="w-full">
      <Suspense>
        <VerifyForm />
      </Suspense>
    </div>
  );
};

export default VerifyPage;
