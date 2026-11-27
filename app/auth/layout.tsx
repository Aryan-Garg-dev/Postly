import { buttonVariants } from '@/components/ui/button'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <main className='h-full min-h-screen flex justify-center items-center'>
      <div className='absolute top-5 left-5'>
        <Link href={"/"} className={buttonVariants({ variant: "secondary" })}>
          <ArrowLeft className='size-4' /> Go Back
        </Link>
      </div>
      <div className='w-full max-w-xl'>
        {children}
      </div>
    </main>
  )
}
