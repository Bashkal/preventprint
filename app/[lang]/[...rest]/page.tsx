import { notFound } from "next/navigation";

// Any unknown address under /en or /tr shows the localized 404 page inside the site layout
export default function CatchAll() {
  notFound();
}
