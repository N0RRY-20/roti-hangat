import { createFileRoute } from '@tanstack/react-router'
import { BakeryStorefront3D } from '#/components/bakery/BakeryStorefront3D'

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return <BakeryStorefront3D />
}
