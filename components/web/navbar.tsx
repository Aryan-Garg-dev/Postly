"use client"

import Link from 'next/link'
import React, { useTransition } from 'react'
import { Button, buttonVariants } from '../ui/button'
import { ThemeToggle } from './theme-toggle'
import { useConvexAuth } from 'convex/react'
import { authClient } from '@/lib/auth-client'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import SearchInput from './search-input'

const Navbar = () => {
	const { isAuthenticated, isLoading } = useConvexAuth();
	const [isPending, startTransition] = useTransition();
	const router = useRouter();

	const handleLogout = () => {
		startTransition(async () => {
			const id = toast.loading("Logging out...");
			await authClient.signOut({
				fetchOptions: {
					onSuccess: () => {
						toast.success("Logged out successfully", { id });
						router.replace("/");
						router.refresh();
					},
					onError: (err) => {
						toast.error(err.error.message, { id })
					}
				}
			})
		})
	}

	return (
		<nav className='w-full py-5 flex items-center justify-between'>
			<div className='flex items-center gap-8'>
				<Link href={"/"}>
					<h1 className='text-3xl font-bold'>
						Next<span className='text-primary'>Pro</span>
					</h1>
				</Link>

				<div className='flex items-center gap-2'>
					<Link className={buttonVariants({ variant: "ghost" })} href={"/"}>Home</Link>
					<Link className={buttonVariants({ variant: "ghost" })} href={"/blog"}>Blog</Link>
					<Link className={buttonVariants({ variant: "ghost" })} href={"/create"}>Create</Link>
				</div>
			</div>

			<div className='flex items-center gap-2'>
				<div className='hidden md:block mr-2'>
					<SearchInput />
				</div>
				{isLoading ? null : isAuthenticated ? (
					<Button onClick={handleLogout} disabled={isPending}>Logout</Button>
				) : (
					<>
						<Link className={buttonVariants()} href="/auth/sign-up" onMouseEnter={() => router.prefetch("/auth/sign-up")}>Sign up</Link>
						<Link className={buttonVariants({ variant: "outline" })} href="/auth/login">Login</Link>
					</>
				)}
				<ThemeToggle />
			</div>
		</nav>
	)
}

export default Navbar