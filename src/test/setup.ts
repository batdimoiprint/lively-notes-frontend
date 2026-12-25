import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";

// Waits end as soon as the element is there. The limit only matters when a
// build or a type check keeps the machine busy.
configure({ asyncUtilTimeout: 5000 });
