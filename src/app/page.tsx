import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div className="flex flex-col gap-4">
        <p className="text-sm font-medium text-primary">Feesly</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Simple fee collection for small private schools.
        </h1>
        <p className="text-lg text-muted-foreground">
          Send fee links to parents, verify payments in one click, and see
          who still has to pay this month.
        </p>
      </div>
      <div>
        <Link href="/login" className={buttonVariants({ size: "lg" })}>
          Log in
        </Link>
      </div>
    </main>
  );
}
