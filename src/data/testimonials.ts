export interface ClientTestimonial {
  id: string;
  name: string;
  role: string;
  city: string;
  quote: string;
  photo: string;
  alt: string;
}

export const clientTestimonials: ClientTestimonial[] = [
  {
    id: "cliente-1",
    name: "Wilmar Roldán",
    role: "Árbitro FIFA",
    city: "Medellín",
    quote: "Necesitaba un portátil para viajar. Me asesoraron bien y salí con la compra hecha.",
    photo: "/testimonials/cliente-1.png",
    alt: "Wilmar Roldán, árbitro FIFA, con su portátil en Gadget Technology",
  },
  {
    id: "cliente-2",
    name: "Andrés Mejía",
    role: "Ingeniero civil",
    city: "Medellín",
    quote: "Comparé opciones en el local, entendí las diferencias y compré el mismo día.",
    photo: "/testimonials/cliente-2.png",
    alt: "Andrés Mejía con su portátil recién comprado en Gadget Technology",
  },
  {
    id: "cliente-3",
    name: "Santiago Vélez",
    role: "Productor audiovisual",
    city: "Medellín",
    quote: "Para video necesitaba potencia sin pagar de más. Asesoría clara y al punto.",
    photo: "/testimonials/cliente-3.png",
    alt: "Santiago Vélez mostrando su portátil en Gadget Technology",
  },
];

/** @deprecated Usar clientTestimonials */
export type Testimonial = ClientTestimonial;

/** @deprecated Usar clientTestimonials */
export const testimonials = clientTestimonials;

/** @deprecated Usar clientTestimonials */
export const clientPhotos = clientTestimonials.map((t) => ({
  id: t.id,
  src: t.photo,
  alt: t.alt,
}));

export function getTestimonialPhotoPath(id: string): string {
  return `/testimonials/${id}.png`;
}
