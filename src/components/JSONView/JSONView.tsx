import { Suspense } from "react";
import dynamic from "next/dynamic";
import type { ReactJsonViewProps } from "react-json-view";

const LazyJSONView = dynamic(() => import("react-json-view").then((mod) => mod.default), {
  ssr: false,
});

const JSONView = (props: ReactJsonViewProps) => (
  <Suspense fallback={<p>Loading...</p>}>
    <LazyJSONView {...props} />
  </Suspense>
);

export default JSONView;
