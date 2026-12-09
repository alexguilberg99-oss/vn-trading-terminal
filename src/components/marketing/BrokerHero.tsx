import Link from "next/link";

export default function BrokerHero() {
  return (
    <section className="hero">
      <div>
        <h1>Tìm hiểu thêm về chúng tôi</h1>
        <p>Hoàng Trọng Nghĩa <span className="up">●</span> Chuyên gia tư vấn chứng khoán</p>
      </div>
      <Link href="/about" className="cta">Tìm hiểu thêm</Link>
    </section>
  );
}
