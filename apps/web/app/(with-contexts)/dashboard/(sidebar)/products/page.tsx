"use client";

import DashboardContent from "@components/admin/dashboard-content";
import { SiteInfoContext } from "@components/contexts";
import { Constants, CourseType, UIConstants } from "@courselit/common-models";
import { capitalize } from "@courselit/utils";
import {
    BTN_NEW_PRODUCT,
    MANAGE_COURSES_PAGE_HEADING,
} from "@ui-config/strings";
import Link from "next/link";
import { useContext, useCallback, useMemo } from "react";
import { Button } from "@components/ui/button";
import {
    ContentCard,
    ContentCardContent,
    ContentCardImage,
    ContentCardHeader,
    Badge,
    getSymbolFromCurrency,
} from "@courselit/components-library";
import {
    Download,
    BookOpen,
    Users,
    Eye,
    EyeOff,
    CheckCircle,
    CircleDashed,
} from "lucide-react";
import { PaginationControls } from "@components/public/pagination";
import { ProductListItem, useProducts } from "@/hooks/use-products";
import {
    Select,
    SelectTrigger,
    SelectContent,
    SelectItem,
    SelectValue,
} from "@components/ui/select";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@components/ui/tooltip";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { EmptyState } from "@/app/(with-contexts)/(with-layout)/products/empty-state";
import Resources from "@components/resources";
import { SkeletonCard } from "@components/skeleton-card";

const ITEMS_PER_PAGE = 9;

const { permissions } = UIConstants;

const breadcrumbs = [{ label: MANAGE_COURSES_PAGE_HEADING, href: "#" }];

function ProductCard({ product }: { product: ProductListItem }) {
    const siteinfo = useContext(SiteInfoContext);

    return (
        <ContentCard href={`/dashboard/product/${product.courseId}`}>
            <ContentCardImage
                src={product.featuredImage?.file || "/courselit_backdrop.webp"}
                alt={product.title}
            />
            <ContentCardContent>
                <ContentCardHeader>{product.title}</ContentCardHeader>
                <div className="flex items-center justify-between gap-2 mb-4">
                    <Badge variant="outline">
                        {product.type.toLowerCase() ===
                        Constants.CourseType.COURSE ? (
                            <BookOpen className="h-4 w-4 mr-1" />
                        ) : (
                            <Download className="h-4 w-4 mr-1" />
                        )}
                        {capitalize(product.type)}
                    </Badge>
                    <div className="flex items-center gap-2">
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    {product.privacy?.toLowerCase() ===
                                    Constants.ProductAccessType.PUBLIC ? (
                                        <Eye className="h-4 w-4 text-muted-foreground" />
                                    ) : (
                                        <EyeOff className="h-4 w-4 text-muted-foreground" />
                                    )}
                                </TooltipTrigger>
                                <TooltipContent>
                                    {product.privacy?.toLowerCase() ===
                                    Constants.ProductAccessType.PUBLIC
                                        ? "Público"
                                        : "Oculto"}
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    {product.published ? (
                                        <CheckCircle className="h-4 w-4 text-muted-foreground" />
                                    ) : (
                                        <CircleDashed className="h-4 w-4 text-muted-foreground" />
                                    )}
                                </TooltipTrigger>
                                <TooltipContent>
                                    {product.published
                                        ? "Publicado"
                                        : "Rascunho"}
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    </div>
                </div>
                <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex items-center text-muted-foreground">
                        <span>
                            <span className="text-base">
                                {getSymbolFromCurrency(
                                    siteinfo.currencyISOCode || "USD",
                                )}{" "}
                            </span>
                            {product.sales.toLocaleString()} vendas
                        </span>
                    </div>
                    <div className="flex items-center text-muted-foreground">
                        <Users className="h-4 w-4 mr-2" />
                        <span>
                            {product.customers.toLocaleString()} clientes
                        </span>
                    </div>
                </div>
            </ContentCardContent>
        </ContentCard>
    );
}

function SkeletonGrid() {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, index) => (
                <SkeletonCard key={index} />
            ))}
        </div>
    );
}

export default function Page() {
    const searchParams = useSearchParams();
    const page = parseInt(searchParams?.get("page") || "1");
    const filter: "all" | CourseType =
        (searchParams?.get("filter") as "all" | CourseType) || "all";
    // const [page, setPage] = useState(parseInt(searchParams?.get("page") || "1") || 1);
    // const [filter, setFilter] = useState<"all" | CourseType>(searchParams?.get("filter") as "all" | CourseType || "all");
    const router = useRouter();

    const filterArray = useMemo(
        () => (filter === "all" ? undefined : [filter.toUpperCase()]),
        [filter],
    );

    const { products, loading, totalPages } = useProducts(
        page,
        ITEMS_PER_PAGE,
        filterArray,
    );

    const handleFilterChange = useCallback((value: "all" | CourseType) => {
        router.push(
            `/dashboard/products?${value !== "all" ? `filter=${value}` : ""}`,
        );
    }, []);

    const handlePageChange = useCallback(
        (value: number) => {
            router.push(
                `/dashboard/products?page=${value}${filter !== "all" ? `&filter=${filter}` : ""}`,
            );
        },
        [filter],
    );

    // if (
    //     !checkPermission(profile.permissions!, [
    //         permissions.manageAnyCourse,
    //         permissions.manageCourse,
    //     ])
    // ) {
    //     return <LoadingScreen />;
    // }

    return (
        <DashboardContent
            breadcrumbs={breadcrumbs}
            permissions={[
                permissions.manageAnyCourse,
                permissions.manageCourse,
            ]}
        >
            {/* <Products address={address} loading={false} siteinfo={siteinfo} /> */}
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-4xl font-semibold mb-4">
                    {MANAGE_COURSES_PAGE_HEADING}
                </h1>
                <div>
                    <Link href="/dashboard/products/new">
                        <Button>{BTN_NEW_PRODUCT}</Button>
                    </Link>
                </div>
            </div>
            {totalPages > 0 && (
                <div className="flex flex-col sm:flex-row justify-between gap-4">
                    <Select value={filter} onValueChange={handleFilterChange}>
                        <SelectTrigger className="w-full sm:w-[180px]">
                            <SelectValue placeholder="Filtrar por tipo" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Todos</SelectItem>
                            {[
                                Constants.CourseType.COURSE,
                                Constants.CourseType.DOWNLOAD,
                            ].map((status) => (
                                <SelectItem value={status} key={status}>
                                    {capitalize(status)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            )}
            {loading ? (
                <SkeletonGrid />
            ) : (
                <>
                    {totalPages > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {products.map((product) => (
                                <ProductCard
                                    key={product.courseId}
                                    product={product}
                                />
                            ))}
                        </div>
                    )}
                    {totalPages === 0 && <EmptyState publicView={false} />}
                </>
            )}
            {totalPages > 0 && (
                <PaginationControls
                    currentPage={page}
                    totalPages={Math.ceil(totalPages / ITEMS_PER_PAGE)}
                    onPageChange={handlePageChange}
                />
            )}

            <Resources
                links={[
                    {
                        href: "https://docs.courselit.app/en/courses/introduction/",
                        text: "Criar um curso",
                    },
                    {
                        href: "https://docs.courselit.app/en/downloads/introduction/",
                        text: "Criar um download digital",
                    },
                ]}
            />
        </DashboardContent>
    );
}
