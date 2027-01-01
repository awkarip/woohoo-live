import Image from "next/image";
import logo from "./logo.png";

/** Logo aplikasi dan kop slip. Selalu hiasan, karena namanya tertulis di sebelahnya. */
export function BrandMark() {
  return <Image src={logo} alt="" width={36} height={36} unoptimized loading="eager" className="size-9 shrink-0 rounded-lg" />;
}
